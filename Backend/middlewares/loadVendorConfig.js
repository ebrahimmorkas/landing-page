const featureAccessService = require('../services/featureAccessService');
const logger = require('../utils/logger');
const common = require('../utils/common');
const { STATUS } = require('../constants/statusConstants');

// Runs after vendorDetection. Loads the vendor's switches (cached) onto:
//   req.websiteMasterData, req.companyMasterData
// A vendor whose CompanyMaster is missing or inactive is not set up on the
// platform, so their website is unavailable (403, recorded in AccessDenied).
const loadVendorConfig = async (req, res, next) => {
    try {
        const { websiteMaster, companyMaster } = await featureAccessService.loadVendorConfig(req.vendorId);

        if (!companyMaster || companyMaster.status !== STATUS.ACTIVE) {
            return common.sendAccessDenied(res, 'This website is currently unavailable.', {
                vendorId: req.vendorId,
                reason: companyMaster ? 'COMPANY_MASTER_INACTIVE' : 'COMPANY_MASTER_MISSING'
            });
        }

        req.websiteMasterData = websiteMaster;
        req.companyMasterData = companyMaster;
        next();
    } catch (error) {
        logger.logException('Exception in loadVendorConfig middleware', { error });
    }
};

// Shorthand used by controllers and services.
const getVendorConfig = (req) => {
    try {
        return { websiteMaster: req.websiteMasterData, companyMaster: req.companyMasterData };
    } catch (error) {
        throw error;
    }
};

module.exports = loadVendorConfig;
module.exports.getVendorConfig = getVendorConfig;
