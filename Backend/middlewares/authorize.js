const logger = require('../utils/logger');
const common = require('../utils/common');

// Factory: only the given primary roles may continue. Runs after authenticate.
//   router.use(authenticate, authorize(USER_ROLES.VENDOR));
const authorize = (...roles) => {
    try {
        return (req, res, next) => {
            try {
                if (!req.user) {
                    return common.sendError(res, 401, 'Please log in to continue.');
                }
                if (!roles.includes(req.user.role)) {
                    return common.sendAccessDenied(res, 'You do not have permission to access this.', {
                        reason: 'ROLE_NOT_ALLOWED',
                        role: req.user.role,
                        allowedRoles: roles
                    });
                }
                next();
            } catch (error) {
                logger.logException('Exception in authorize middleware', { roles, error });
            }
        };
    } catch (error) {
        throw error;
    }
};

module.exports = authorize;
