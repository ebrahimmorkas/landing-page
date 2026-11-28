const express = require('express');
const mediaController = require('../controllers/mediaController');
const {
    mediaTypeParamSchema,
    mediaTypeAndIdParamSchema,
    mediaModuleParamSchema,
    mediaModuleAndIdParamSchema,
    listMediaQuerySchema
} = require('../middlewares/validations/mediaValidations');
const validate = require('../middlewares/validate');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const checkMediaPermission = require('../middlewares/checkMediaPermission');
const checkMediaModuleAccess = require('../middlewares/checkMediaModuleAccess');
const mediaUpload = require('../middlewares/mediaUpload');
const { USER_ROLES } = require('../constants/authConstants');
const { ACTIONS } = require('../constants/moduleConstants');
const router = express.Router();

// Images, videos and files: :mediaType = image | video | file.
// Mounted behind vendorDetection + ensureVendorDataCached (server.js).

// Public - the landing page shows these without a login. A logged-in
// admin-panel user gets a few extra fields.
router.get(
    '/:mediaType',
    authenticate.optional,
    validate(mediaTypeParamSchema, 'params'),
    validate(listMediaQuerySchema, 'query'),
    mediaController.listMedia
);
router.get(
    '/:mediaType/:mediaId',
    authenticate.optional,
    validate(mediaTypeAndIdParamSchema, 'params'),
    mediaController.getMedia
);

// Admin panel. The params are validated BEFORE the permission check (unlike
// other routes) because the permission depends on the module in the URL.
// The upload is read (mediaUpload) only after the permission check passes.
const admin = [authenticate, authorize(USER_ROLES.VENDOR)];

router.post(
    '/:mediaType/:module',
    ...admin,
    validate(mediaModuleParamSchema, 'params'),
    checkMediaPermission(ACTIONS.CREATE),
    checkMediaModuleAccess(ACTIONS.CREATE),
    mediaUpload,
    mediaController.uploadMedia
);
router.put(
    '/:mediaType/:module/:mediaId',
    ...admin,
    validate(mediaModuleAndIdParamSchema, 'params'),
    checkMediaPermission(ACTIONS.UPDATE),
    checkMediaModuleAccess(ACTIONS.UPDATE),
    mediaUpload,
    mediaController.replaceMedia
);
router.delete(
    '/:mediaType/:module/:mediaId',
    ...admin,
    validate(mediaModuleAndIdParamSchema, 'params'),
    checkMediaPermission(ACTIONS.DELETE),
    mediaController.deleteMedia
);

module.exports = router;
