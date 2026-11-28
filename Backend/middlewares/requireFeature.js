const logger = require('../utils/logger');
const common = require('../utils/common');

// Factory: blocks the route unless `flag` is on in BOTH WebsiteMaster and the
// vendor's CompanyMaster. Must run after ensureVendorDataCached.
//   router.use(requireFeature(FEATURE_FLAGS.ROLE_MASTER));
const requireFeature = (flag) => {
    try {
        return (req, res, next) => {
            try {
                const result = common.checkFeatureOnOrOff(flag, req.websiteMasterData, req.companyMasterData);
                if (!result.isSuccess) return common.sendResult(res, result);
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
