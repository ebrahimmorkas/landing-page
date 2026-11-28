const CompanyMaster = require('../models/CompanyMaster');
const redisService = require('./redisService');
const redisKeys = require('../utils/redisKeys');
const audit = require('../utils/audit');

const CACHE_TTL_SECONDS = 3600;

// CompanyMaster is managed directly in MongoDB by the platform owner (there
// are no platform routes), so this service only reads it.

// The vendor's non-deleted document from the DB (no cache).
const findCompanyMaster = async (vendorId) => {
    try {
        return await CompanyMaster.findOne({ vendorId, ...audit.notDeleted() }).lean();
    } catch (error) {
        throw error;
    }
};

// What to cache and how - shared by fetchCompanyMasterByVendorId and the
// single MGET in featureAccessService.loadVendorData.
const cacheEntry = (vendorId) => {
    try {
        return { key: redisKeys.companyMaster(vendorId), fetch: () => findCompanyMaster(vendorId), ttl: CACHE_TTL_SECONDS };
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

module.exports = {
    cacheEntry,
    fetchCompanyMasterByVendorId
};
