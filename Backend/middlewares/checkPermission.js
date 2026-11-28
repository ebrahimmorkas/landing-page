const permissionService = require('../services/permissionService');
const logger = require('../utils/logger');
const common = require('../utils/common');

// Factory: the logged-in user must hold `action` on `moduleCode`.
//   owner      -> any action on any module provided to the vendor
//   admin user -> what their Role Master role grants
// Runs after ensureVendorDataCached + authenticate.
//   router.delete('/:id', checkPermission(MODULES.BANNER.code, ACTIONS.DELETE), ...)
const checkPermission = (moduleCode, action) => {
    try {
        return async (req, res, next) => {
            try {
                const allowed = await permissionService.hasPermission(
                    req.user, moduleCode, action, req.websiteMasterData, req.companyMasterData
                );
                if (!allowed) {
                    return common.sendAccessDenied(res, 'You do not have permission to perform this action.', {
                        reason: 'NO_PERMISSION',
                        module: moduleCode,
                        action
                    });
                }
                next();
            } catch (error) {
                logger.logException('Exception in checkPermission middleware', { moduleCode, action, error });
            }
        };
    } catch (error) {
        throw error;
    }
};

module.exports = checkPermission;
