const websiteMasterService = require('./websiteMasterService');
const companyMasterService = require('./companyMasterService');
const { MODULES } = require('../constants/moduleConstants');
const { STATUS } = require('../constants/statusConstants');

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

// A feature is ON only when it is ON in BOTH WebsiteMaster (platform-wide)
// and the vendor's CompanyMaster, and both documents are active.
// A null flag means "always on".
const isFeatureOn = (flag, websiteMaster, companyMaster) => {
    try {
        if (!flag) return true;
        return websiteMaster?.status === STATUS.ACTIVE
            && companyMaster?.status === STATUS.ACTIVE
            && websiteMaster[flag] === true
            && companyMaster[flag] === true;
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
    isFeatureOn,
    getProvidedModules,
    isModuleProvided
};
