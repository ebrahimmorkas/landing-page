const CompanyMaster = require('../models/CompanyMaster');
const vendorService = require('./vendorService');
const redisService = require('./redisService');
const redisKeys = require('../utils/redisKeys');
const logger = require('../utils/logger');
const common = require('../utils/common');
const audit = require('../utils/audit');

const CACHE_TTL_SECONDS = 3600;

// The vendor's non-deleted document from the DB (no cache).
const findCompanyMaster = async (vendorId) => {
    try {
        return await CompanyMaster.findOne({ vendorId, ...audit.notDeleted() }).lean();
    } catch (error) {
        throw error;
    }
};

// Cached read - used by every request that needs the vendor's entitlements.
const fetchCompanyMasterByVendorId = async (vendorId) => {
    try {
        return await redisService.getOrSet(
            redisKeys.companyMaster(vendorId),
            () => findCompanyMaster(vendorId),
            CACHE_TTL_SECONDS
        );
    } catch (error) {
        throw error;
    }
};

const clearCache = async (vendorId) => {
    try {
        await redisService.del(redisKeys.companyMaster(vendorId));
    } catch (error) {
        throw error;
    }
};

const getCompanyMaster = async (vendorId) => {
    try {
        const companyMaster = await fetchCompanyMasterByVendorId(vendorId);
        if (!companyMaster) {
            return common.returnResult(false, 404, 'Company master not found');
        }
        return common.returnResult(true, 200, 'Company master fetched successfully', { companyMaster });
    } catch (error) {
        throw error;
    }
};

const createCompanyMaster = async (vendorId, data, actorId) => {
    try {
        if (!(await vendorService.vendorExists(vendorId))) {
            return common.returnResult(false, 404, 'Vendor not found. Create the vendor first.');
        }

        const existing = await findCompanyMaster(vendorId);
        if (existing) {
            return common.returnResult(false, 409, 'Company master already exists for this vendor. Update it instead.');
        }

        const created = await CompanyMaster.create({
            ...data,
            vendorId,
            ...audit.createAudit(actorId)
        });
        await clearCache(vendorId);

        logger.logInfo(1, 0, 'Company master created', { vendorId });
        return common.returnResult(true, 201, 'Company master created successfully', { companyMaster: created.toObject() });
    } catch (error) {
        throw error;
    }
};

// Shared by update / status change / delete: applies $set to the vendor's
// non-deleted document and clears its cache.
const applyUpdate = async (vendorId, set) => {
    try {
        const updated = await CompanyMaster.findOneAndUpdate(
            { vendorId, ...audit.notDeleted() },
            { $set: set },
            { returnDocument: 'after', runValidators: true }
        ).lean();

        if (updated) await clearCache(vendorId);
        return updated;
    } catch (error) {
        throw error;
    }
};

const updateCompanyMaster = async (vendorId, data, actorId) => {
    try {
        const updated = await applyUpdate(vendorId, { ...data, ...audit.updateAudit(actorId) });
        if (!updated) {
            return common.returnResult(false, 404, 'Company master not found');
        }

        logger.logInfo(1, 0, 'Company master updated', { vendorId });
        return common.returnResult(true, 200, 'Company master updated successfully', { companyMaster: updated });
    } catch (error) {
        throw error;
    }
};

const changeCompanyMasterStatus = async (vendorId, status, actorId) => {
    try {
        const updated = await applyUpdate(vendorId, audit.statusChangeAudit(status, actorId));
        if (!updated) {
            return common.returnResult(false, 404, 'Company master not found');
        }

        logger.logInfo(1, 0, 'Company master status changed', { vendorId, status });
        return common.returnResult(true, 200, 'Company master status updated successfully', { companyMaster: updated });
    } catch (error) {
        throw error;
    }
};

const deleteCompanyMaster = async (vendorId, actorId) => {
    try {
        const updated = await applyUpdate(vendorId, audit.deleteAudit(actorId));
        if (!updated) {
            return common.returnResult(false, 404, 'Company master not found');
        }

        logger.logInfo(1, 0, 'Company master deleted', { vendorId });
        return common.returnResult(true, 200, 'Company master deleted successfully');
    } catch (error) {
        throw error;
    }
};

module.exports = {
    fetchCompanyMasterByVendorId,
    getCompanyMaster,
    createCompanyMaster,
    updateCompanyMaster,
    changeCompanyMasterStatus,
    deleteCompanyMaster
};
