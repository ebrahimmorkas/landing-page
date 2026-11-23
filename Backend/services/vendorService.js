const Vendor = require('../models/Vendor');
const redisService = require('./redisService');
const redisKeys = require('../utils/redisKeys');
const logger = require('../utils/logger');
const common = require('../utils/common');
const audit = require('../utils/audit');
const { normalizeDomain, normalizeDomains } = require('../utils/domain');

const CACHE_TTL_SECONDS = 3600;

// --- Domain lookup (used by vendorDetection on every request) ---------------

const findVendorByDomain = async (domain) => {
    try {
        return await Vendor.findOne({ domains: domain, ...audit.notDeleted() }).lean();
    } catch (error) {
        throw error;
    }
};

// Cached: domain -> non-deleted vendor (active OR inactive - the middleware
// decides what inactive means). Unknown domains aren't cached.
const fetchVendorByDomain = async (domain) => {
    try {
        const normalized = normalizeDomain(domain);
        if (!normalized) return null;

        return await redisService.getOrSet(
            redisKeys.vendorByDomain(normalized),
            () => findVendorByDomain(normalized),
            CACHE_TTL_SECONDS
        );
    } catch (error) {
        throw error;
    }
};

const clearDomainCache = async (domains = []) => {
    try {
        await Promise.all(domains.map((domain) => redisService.del(redisKeys.vendorByDomain(domain))));
    } catch (error) {
        throw error;
    }
};

// --- Helpers -----------------------------------------------------------------

// Domains from `domains` already used by another non-deleted vendor.
const findTakenDomains = async (domains, excludeVendorId = null) => {
    try {
        if (!domains.length) return [];
        const filter = { domains: { $in: domains }, ...audit.notDeleted() };
        if (excludeVendorId) filter._id = { $ne: excludeVendorId };

        const others = await Vendor.find(filter, { domains: 1 }).lean();
        const taken = new Set(others.flatMap((vendor) => vendor.domains));
        return domains.filter((domain) => taken.has(domain));
    } catch (error) {
        throw error;
    }
};

const domainsTakenResult = (taken) => {
    try {
        return common.returnResult(false, 409, `Domain already belongs to another vendor: ${taken.join(', ')}`);
    } catch (error) {
        throw error;
    }
};

const isDuplicateKeyError = (error) => {
    try {
        return error?.code === 11000;
    } catch (err) {
        throw err;
    }
};

const findVendor = async (vendorId) => {
    try {
        return await Vendor.findOne({ _id: vendorId, ...audit.notDeleted() }).lean();
    } catch (error) {
        throw error;
    }
};

// Applies $set to a non-deleted vendor and clears the cache of every domain
// it had before and has after.
const applyUpdate = async (vendorId, set) => {
    try {
        const before = await findVendor(vendorId);
        if (!before) return null;

        const updated = await Vendor.findOneAndUpdate(
            { _id: vendorId, ...audit.notDeleted() },
            { $set: set },
            { returnDocument: 'after', runValidators: true }
        ).lean();

        if (updated) {
            await clearDomainCache([...new Set([...before.domains, ...updated.domains])]);
        }
        return updated;
    } catch (error) {
        throw error;
    }
};

// --- Platform-owner operations -----------------------------------------------

const listVendors = async () => {
    try {
        const vendors = await Vendor.find(audit.notDeleted()).sort({ createdAt: -1 }).lean();
        return common.returnResult(true, 200, 'Vendors fetched successfully', { vendors });
    } catch (error) {
        throw error;
    }
};

const getVendor = async (vendorId) => {
    try {
        const vendor = await findVendor(vendorId);
        if (!vendor) {
            return common.returnResult(false, 404, 'Vendor not found');
        }
        return common.returnResult(true, 200, 'Vendor fetched successfully', { vendor });
    } catch (error) {
        throw error;
    }
};

// Used by other services (e.g. companyMasterService) to check a vendorId.
const vendorExists = async (vendorId) => {
    try {
        return !!(await findVendor(vendorId));
    } catch (error) {
        throw error;
    }
};

const createVendor = async (data, actorId) => {
    try {
        const domains = normalizeDomains(data.domains);
        const taken = await findTakenDomains(domains);
        if (taken.length) return domainsTakenResult(taken);

        const created = await Vendor.create({
            ...data,
            domains,
            ...audit.createAudit(actorId)
        });
        await clearDomainCache(domains);

        logger.logInfo(1, 0, 'Vendor created', { vendorId: created._id, domains });
        return common.returnResult(true, 201, 'Vendor created successfully', { vendor: created.toObject() });
    } catch (error) {
        // Another request claimed one of the domains between check and insert.
        if (isDuplicateKeyError(error)) return domainsTakenResult(normalizeDomains(data.domains));
        throw error;
    }
};

// `domains`, when sent, REPLACES the vendor's whole list.
const updateVendor = async (vendorId, data, actorId) => {
    try {
        const set = { ...data, ...audit.updateAudit(actorId) };

        if (data.domains) {
            set.domains = normalizeDomains(data.domains);
            const taken = await findTakenDomains(set.domains, vendorId);
            if (taken.length) return domainsTakenResult(taken);
        }

        const updated = await applyUpdate(vendorId, set);
        if (!updated) {
            return common.returnResult(false, 404, 'Vendor not found');
        }

        logger.logInfo(1, 0, 'Vendor updated', { vendorId });
        return common.returnResult(true, 200, 'Vendor updated successfully', { vendor: updated });
    } catch (error) {
        if (isDuplicateKeyError(error)) return domainsTakenResult(normalizeDomains(data.domains || []));
        throw error;
    }
};

const changeVendorStatus = async (vendorId, status, actorId) => {
    try {
        const updated = await applyUpdate(vendorId, audit.statusChangeAudit(status, actorId));
        if (!updated) {
            return common.returnResult(false, 404, 'Vendor not found');
        }

        logger.logInfo(1, 0, 'Vendor status changed', { vendorId, status });
        return common.returnResult(true, 200, 'Vendor status updated successfully', { vendor: updated });
    } catch (error) {
        throw error;
    }
};

// Soft delete. The domains are released (moved to releasedDomains) so they
// can be given to another vendor.
const deleteVendor = async (vendorId, actorId) => {
    try {
        const vendor = await findVendor(vendorId);
        if (!vendor) {
            return common.returnResult(false, 404, 'Vendor not found');
        }

        await Vendor.updateOne(
            { _id: vendorId },
            { $set: { ...audit.deleteAudit(actorId), domains: [], releasedDomains: vendor.domains } }
        );
        await clearDomainCache(vendor.domains);

        logger.logInfo(1, 0, 'Vendor deleted', { vendorId, releasedDomains: vendor.domains });
        return common.returnResult(true, 200, 'Vendor deleted successfully');
    } catch (error) {
        throw error;
    }
};

module.exports = {
    fetchVendorByDomain,
    vendorExists,
    listVendors,
    getVendor,
    createVendor,
    updateVendor,
    changeVendorStatus,
    deleteVendor
};
