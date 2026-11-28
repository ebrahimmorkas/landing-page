const websiteMasterService = require('./websiteMasterService');
const companyMasterService = require('./companyMasterService');
const companySettingsService = require('./companySettingsService');
const redisService = require('./redisService');
const { MODULES } = require('../constants/moduleConstants');
const common = require('../utils/common');

// Loads the two switch documents for a vendor (both cached).
const loadVendorConfig = async (vendorId) => {
    try {
        const [websiteMaster, companyMaster] = await Promise.all([
            websiteMasterService.fetchWebsiteMaster(),
            companyMasterService.fetchCompanyMasterByVendorId(vendorId)
        ]);
        return { websiteMaster, companyMaster };
    } catch (error) {
        throw error;
    }
};

// Everything ensureVendorDataCached puts on req, in ONE Redis round trip
// (MGET). Only the entries missing from the cache are read from MongoDB.
const loadVendorData = async (vendorId) => {
    try {
        const [websiteMaster, companyMaster, companySettings] = await redisService.mgetOrSet([
            websiteMasterService.cacheEntry(),
            companyMasterService.cacheEntry(vendorId),
            companySettingsService.cacheEntry(vendorId)
        ]);
        return { websiteMaster, companyMaster, companySettings };
    } catch (error) {
        throw error;
    }
};

// Boolean form of common.checkFeatureOnOrOff (the single source of the rule:
// ON in BOTH WebsiteMaster and the vendor's CompanyMaster, both active;
// a null flag means "always on").
const isFeatureOn = (flag, websiteMaster, companyMaster) => {
    try {
        return common.checkFeatureOnOrOff(flag, websiteMaster, companyMaster).isSuccess;
    } catch (error) {
        throw error;
    }
};

// The admin-panel modules provided to this vendor right now.
const getProvidedModules = (websiteMaster, companyMaster) => {
    try {
        return Object.values(MODULES).filter((module) => isFeatureOn(module.featureFlag, websiteMaster, companyMaster));
    } catch (error) {
        throw error;
    }
};

const isModuleProvided = (moduleCode, websiteMaster, companyMaster) => {
    try {
        const module = MODULES[moduleCode];
        return !!module && isFeatureOn(module.featureFlag, websiteMaster, companyMaster);
    } catch (error) {
        throw error;
    }
};

module.exports = {
    loadVendorConfig,
    loadVendorData,
    isFeatureOn,
    getProvidedModules,
    isModuleProvided
};
