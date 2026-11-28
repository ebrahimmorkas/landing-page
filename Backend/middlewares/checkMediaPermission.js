const permissionService = require('../services/permissionService');
const logger = require('../utils/logger');
const common = require('../utils/common');
const { MEDIA_TYPE_CONFIG } = require('../constants/mediaConstants');

// Factory: like checkPermission, but the module comes from the URL
// (/api/media/:mediaType/:module). An upload belongs to the admin module that
// uses it (MEDIA_TYPE_CONFIG[type].modules[module].moduleCode) - there is no
// separate permission for images, videos or files. E.g. a staff member who
// may create in Company Settings may upload a company logo. The module's
// feature flag applies too (permissionService only grants provided modules).
// Runs after validate(params), which guarantees the type and module are known.
const checkMediaPermission = (action) => {
    try {
        return async (req, res, next) => {
            try {
                const { mediaType, module: moduleKey } = req.params;
                const mediaModule = MEDIA_TYPE_CONFIG[mediaType].modules[moduleKey];
                const allowed = await permissionService.hasPermission(
                    req.user, mediaModule.moduleCode, action, req.websiteMasterData, req.companyMasterData
                );
                if (!allowed) {
                    return common.sendAccessDenied(res, 'You do not have permission to perform this action.', {
                        reason: 'NO_PERMISSION',
                        module: mediaModule.moduleCode,
                        mediaType,
                        mediaModule: mediaModule.key,
                        action
                    });
                }
                next();
            } catch (error) {
                logger.logException('Exception in checkMediaPermission middleware', { vendorId: req.vendorId, action, error });
            }
        };
    } catch (error) {
        throw error;
    }
};

module.exports = checkMediaPermission;
