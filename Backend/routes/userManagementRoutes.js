const express = require('express');
const userManagementController = require('../controllers/userManagementController');
const { createAdminUserSchema, updateAdminUserSchema } = require('../middlewares/validations/userManagementValidations');
const { userIdParamSchema, changeStatusSchema, paginationQuerySchema } = require('../middlewares/validations/commonValidations');
const validate = require('../middlewares/validate');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const requireFeature = require('../middlewares/requireFeature');
const checkPermission = require('../middlewares/checkPermission');
const { USER_ROLES } = require('../constants/authConstants');
const { MODULES, ACTIONS } = require('../constants/moduleConstants');
const router = express.Router();

// The Users module: admin-panel accounts the vendor creates and assigns roles
// to. Mounted behind vendorDetection + ensureVendorDataCached (server.js).
router.use(authenticate, authorize(USER_ROLES.VENDOR), requireFeature(MODULES.USERS.featureFlag));

const can = (action) => {
    try {
        return checkPermission(MODULES.USERS.code, action);
    } catch (error) {
        throw error;
    }
};
const userParam = validate(userIdParamSchema, 'params');

router.get('/', can(ACTIONS.VIEW), validate(paginationQuerySchema, 'query'), userManagementController.listAdminUsers);
router.get('/:userId', can(ACTIONS.VIEW), userParam, userManagementController.getAdminUser);
router.post('/', can(ACTIONS.CREATE), validate(createAdminUserSchema, 'body'), userManagementController.createAdminUser);
router.put('/:userId', can(ACTIONS.UPDATE), userParam, validate(updateAdminUserSchema, 'body'), userManagementController.updateAdminUser);
router.patch('/:userId/status', can(ACTIONS.UPDATE), userParam, validate(changeStatusSchema, 'body'), userManagementController.changeAdminUserStatus);
router.delete('/:userId', can(ACTIONS.DELETE), userParam, userManagementController.deleteAdminUser);

module.exports = router;
