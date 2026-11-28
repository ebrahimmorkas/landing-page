const mediaService = require('../services/mediaService');
const logger = require('../utils/logger');
const common = require('../utils/common');
const { ACTIONS } = require('../constants/moduleConstants');

// Factory: runs after checkMediaPermission and BEFORE mediaUpload reads the
// file, so an upload the vendor's plan doesn't allow is refused without
// receiving it. Asks the module (mediaService.checkModuleUpload) - e.g.
// banner videos need CompanyMaster.isVideoUploadAllowedInBanner and must stay
// within numberOfVideosAllowedInBanner.
// action: ACTIONS.CREATE (upload) or ACTIONS.UPDATE (replace).
const checkMediaModuleAccess = (action) => {
    try {
        return async (req, res, next) => {
            try {
                const result = await mediaService.checkModuleUpload({
                    vendorId: req.vendorId,
                    mediaType: req.params.mediaType,
                    moduleKey: req.params.module,
                    isReplace: action === ACTIONS.UPDATE,
                    companyMaster: req.companyMasterData
                });
                if (!result.isSuccess) return common.sendResult(res, result);
                next();
            } catch (error) {
                logger.logException('Exception in checkMediaModuleAccess middleware', { vendorId: req.vendorId, action, error });
            }
        };
    } catch (error) {
        throw error;
    }
};

module.exports = checkMediaModuleAccess;
