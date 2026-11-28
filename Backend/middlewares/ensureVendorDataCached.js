const featureAccessService = require('../services/featureAccessService');
const logger = require('../utils/logger');
const common = require('../utils/common');
const { STATUS } = require('../constants/statusConstants');

// Runs after vendorDetection. Loads the vendor's data (cached in Redis, read
// with a single MGET) onto:
//   req.websiteMasterData   - platform-wide switches
//   req.companyMasterData   - the vendor's entitlements
//   req.companySettingsData - the vendor's own settings (active or inactive),
//                             or null when the vendor hasn't created them yet
// A vendor whose CompanyMaster is missing or inactive is not set up on the
// platform, so their website is unavailable (403, recorded in AccessDenied).
// Missing CompanySettings does NOT block: a new vendor must still be able to
// open the admin panel and create them.
const ensureVendorDataCached = async (req, res, next) => {
    try {
        // One Redis round trip for all three (MGET).
        const { websiteMaster, companyMaster, companySettings } = await featureAccessService.loadVendorData(req.vendorId);

        if (!companyMaster || companyMaster.status !== STATUS.ACTIVE) {
            return common.sendAccessDenied(res, 'This website is currently unavailable.', {
                vendorId: req.vendorId,
                reason: companyMaster ? 'COMPANY_MASTER_INACTIVE' : 'COMPANY_MASTER_MISSING'
            });
        }

        req.websiteMasterData = websiteMaster;
        req.companyMasterData = companyMaster;
        req.companySettingsData = companySettings || null;
        next();
    } catch (error) {
        logger.logException('Exception in ensureVendorDataCached middleware', { error });
    }
};

// Shorthand used by controllers and services.
const getVendorConfig = (req) => {
    try {
        return {
            websiteMaster: req.websiteMasterData,
            companyMaster: req.companyMasterData,
            companySettings: req.companySettingsData
        };
    } catch (error) {
        throw error;
    }
};

module.exports = ensureVendorDataCached;
module.exports.getVendorConfig = getVendorConfig;
