const CompanySettings = require('../models/CompanySettings');
const redisService = require('./redisService');
const redisKeys = require('../utils/redisKeys');
const logger = require('../utils/logger');
const common = require('../utils/common');
const audit = require('../utils/audit');
const { STATUS } = require('../constants/statusConstants');

const CACHE_TTL_SECONDS = 3600;

// Fields the public landing page may see. Audit fields (who changed what)
// stay admin-only.
const PUBLIC_FIELDS = ['companyName', 'companyLogo'];

// The vendor's non-deleted document from the DB (no cache).
const findCompanySettings = async (vendorId) => {
    try {
        return await CompanySettings.findOne({ vendorId, ...audit.notDeleted() }).lean();
    } catch (error) {
        throw error;
    }
};

// Cached read. Returns active AND inactive settings - callers decide.
const fetchCompanySettingsByVendorId = async (vendorId) => {
    try {
        return await redisService.getOrSet(
            redisKeys.companySettings(vendorId),
            () => findCompanySettings(vendorId),
            CACHE_TTL_SECONDS
        );
    } catch (error) {
        throw error;
    }
};

const clearCache = async (vendorId) => {
    try {
        await redisService.del(redisKeys.companySettings(vendorId));
    } catch (error) {
        throw error;
    }
};

const pickPublicFields = (settings) => {
    try {
        const result = {};
        for (const field of PUBLIC_FIELDS) result[field] = settings[field];
        return result;
    } catch (error) {
        throw error;
    }
};

// Landing page read: only ACTIVE settings, only public fields.
const getPublicCompanySettings = async (vendorId) => {
    try {
        const settings = await fetchCompanySettingsByVendorId(vendorId);
        if (!settings || settings.status !== STATUS.ACTIVE) {
            return common.returnResult(false, 404, 'Company settings not found');
        }
        return common.returnResult(true, 200, 'Company settings fetched successfully', {
            companySettings: pickPublicFields(settings)
        });
    } catch (error) {
        throw error;
    }
};

// Admin read: the full document, active or inactive.
const getCompanySettings = async (vendorId) => {
    try {
        const settings = await fetchCompanySettingsByVendorId(vendorId);
        if (!settings) {
            return common.returnResult(false, 404, 'Company settings not found');
        }
        return common.returnResult(true, 200, 'Company settings fetched successfully', { companySettings: settings });
    } catch (error) {
        throw error;
    }
};

// The vendor's CompanyMaster being active is already guaranteed by the
// loadVendorConfig middleware on every company-settings route.
const createCompanySettings = async (vendorId, data, actorId) => {
    try {
        const existing = await findCompanySettings(vendorId);
        if (existing) {
            return common.returnResult(false, 409, 'Company settings already exist. Update them instead.');
        }

        const created = await CompanySettings.create({
            ...data,
            vendorId,
            ...audit.createAudit(actorId)
        });
        await clearCache(vendorId);

        logger.logInfo(1, 0, 'Company settings created', { vendorId });
        return common.returnResult(true, 201, 'Company settings created successfully', { companySettings: created.toObject() });
    } catch (error) {
        throw error;
    }
};

// Shared by update / status change / delete: applies $set to the vendor's
// non-deleted document and clears its cache.
const applyUpdate = async (vendorId, set) => {
    try {
        const updated = await CompanySettings.findOneAndUpdate(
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

const updateCompanySettings = async (vendorId, data, actorId) => {
    try {
        const updated = await applyUpdate(vendorId, { ...data, ...audit.updateAudit(actorId) });
        if (!updated) {
            return common.returnResult(false, 404, 'Company settings not found');
        }

        logger.logInfo(1, 0, 'Company settings updated', { vendorId });
        return common.returnResult(true, 200, 'Company settings updated successfully', { companySettings: updated });
    } catch (error) {
        throw error;
    }
};

const changeCompanySettingsStatus = async (vendorId, status, actorId) => {
    try {
        const updated = await applyUpdate(vendorId, audit.statusChangeAudit(status, actorId));
        if (!updated) {
            return common.returnResult(false, 404, 'Company settings not found');
        }

        logger.logInfo(1, 0, 'Company settings status changed', { vendorId, status });
        return common.returnResult(true, 200, 'Company settings status updated successfully', { companySettings: updated });
    } catch (error) {
        throw error;
    }
};

const deleteCompanySettings = async (vendorId, actorId) => {
    try {
        const updated = await applyUpdate(vendorId, audit.deleteAudit(actorId));
        if (!updated) {
            return common.returnResult(false, 404, 'Company settings not found');
        }

        logger.logInfo(1, 0, 'Company settings deleted', { vendorId });
        return common.returnResult(true, 200, 'Company settings deleted successfully');
    } catch (error) {
        throw error;
    }
};

module.exports = {
    fetchCompanySettingsByVendorId,
    getPublicCompanySettings,
    getCompanySettings,
    createCompanySettings,
    updateCompanySettings,
    changeCompanySettingsStatus,
    deleteCompanySettings
};
