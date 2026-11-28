const express = require('express');
const pageContentController = require('../controllers/pageContentController');
const { nodeIdParamSchema, saveContentSchema } = require('../middlewares/validations/pageContentValidations');
const validate = require('../middlewares/validate');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const checkPermission = require('../middlewares/checkPermission');
const { USER_ROLES } = require('../constants/authConstants');
const { MODULES, ACTIONS } = require('../constants/moduleConstants');
const router = express.Router();

// Mounted behind vendorDetection + ensureVendorDataCached (server.js).
// No feature flag: the module is always provided (MODULES.PAGE_CONTENT).
// The sections come from the layout, so the vendor never creates one:
// saving content (new or changed) is `update`, removing it is `delete`.
// The website reads this content through GET /api/site/public.

const admin = (action) => {
    try {
        return [authenticate, authorize(USER_ROLES.VENDOR), checkPermission(MODULES.PAGE_CONTENT.code, action)];
    } catch (error) {
        throw error;
    }
};
const nodeIdParam = validate(nodeIdParamSchema, 'params');

router.get('/', ...admin(ACTIONS.VIEW), pageContentController.listContentNodes);
router.get('/:nodeId', ...admin(ACTIONS.VIEW), nodeIdParam, pageContentController.getContent);
router.put('/:nodeId', ...admin(ACTIONS.UPDATE), nodeIdParam, validate(saveContentSchema, 'body'), pageContentController.saveContent);
router.delete('/:nodeId', ...admin(ACTIONS.DELETE), nodeIdParam, pageContentController.deleteContent);

module.exports = router;
