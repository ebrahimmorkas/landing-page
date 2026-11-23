const featureAccessService = require('../services/featureAccessService');
const logger = require('../utils/logger');
const common = require('../utils/common');

// Factory: blocks the route unless `flag` is on in BOTH WebsiteMaster and the
// vendor's CompanyMaster. Must run after loadVendorConfig.
//   router.use(requireFeature(FEATURE_FLAGS.ROLE_MASTER));
const requireFeature = (flag) => {
    try {
        return (req, res, next) => {
            try {
                if (!featureAccessService.isFeatureOn(flag, req.websiteMasterData, req.companyMasterData)) {
                    return common.sendAccessDenied(res, 'This feature is not available on your website.', {
                        reason: 'FEATURE_OFF',
                        feature: flag
                    });
                }
                next();
            } catch (error) {
                logger.logException('Exception in requireFeature middleware', { flag, error });
            }
        };
    } catch (error) {
        throw error;
    }
};

module.exports = requireFeature;
