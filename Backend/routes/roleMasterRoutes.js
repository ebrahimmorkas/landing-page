const express = require('express');
const roleMasterController = require('../controllers/roleMasterController');
const { createRoleSchema, updateRoleSchema } = require('../middlewares/validations/roleMasterValidations');
const { roleIdParamSchema, changeStatusSchema, paginationQuerySchema } = require('../middlewares/validations/commonValidations');
const validate = require('../middlewares/validate');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const requireFeature = require('../middlewares/requireFeature');
const checkPermission = require('../middlewares/checkPermission');
const { USER_ROLES } = require('../constants/authConstants');
const { FEATURE_FLAGS } = require('../constants/featureConstants');
const { MODULES, ACTIONS } = require('../constants/moduleConstants');
const router = express.Router();

// Mounted behind vendorDetection + ensureVendorDataCached (server.js).
router.use(authenticate, authorize(USER_ROLES.VENDOR), requireFeature(FEATURE_FLAGS.ROLE_MASTER));

const can = (action) => {
    try {
        return checkPermission(MODULES.ROLE_MASTER.code, action);
    } catch (error) {
        throw error;
    }
};
const roleParam = validate(roleIdParamSchema, 'params');

// The modules the role form can offer (those provided to this vendor).
router.get('/modules', can(ACTIONS.VIEW), roleMasterController.getAssignableModules);
router.get('/', can(ACTIONS.VIEW), validate(paginationQuerySchema, 'query'), roleMasterController.listRoles);
router.get('/:roleId', can(ACTIONS.VIEW), roleParam, roleMasterController.getRole);
router.post('/', can(ACTIONS.CREATE), validate(createRoleSchema, 'body'), roleMasterController.createRole);
router.put('/:roleId', can(ACTIONS.UPDATE), roleParam, validate(updateRoleSchema, 'body'), roleMasterController.updateRole);
router.patch('/:roleId/status', can(ACTIONS.UPDATE), roleParam, validate(changeStatusSchema, 'body'), roleMasterController.changeRoleStatus);
router.delete('/:roleId', can(ACTIONS.DELETE), roleParam, roleMasterController.deleteRole);

module.exports = router;
