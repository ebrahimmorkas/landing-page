const express = require('express');
const bannerController = require('../controllers/bannerController');
const {
    bannerIdParamSchema,
    createBannerSchema,
    updateBannerSchema,
    changePrecedenceSchema,
    deleteBannerQuerySchema,
    listBannersQuerySchema,
    lookupBannersQuerySchema,
    previewPrecedenceQuerySchema
} = require('../middlewares/validations/bannerValidations');
const { changeStatusSchema } = require('../middlewares/validations/commonValidations');
const validate = require('../middlewares/validate');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const checkPermission = require('../middlewares/checkPermission');
const requireFeature = require('../middlewares/requireFeature');
const { USER_ROLES } = require('../constants/authConstants');
const { FEATURE_FLAGS } = require('../constants/featureConstants');
const { MODULES, ACTIONS } = require('../constants/moduleConstants');

const router = express.Router();

// Mounted behind vendorDetection + ensureVendorDataCached (server.js).
// The image / video itself is uploaded through /api/media (module
// bannerImage / bannerVideo, same BANNERS permissions); these routes save the
// banner that uses it.

// Public - what the website shows. No login. Returns an empty list (without
// reading the database) when the feature or the vendor's showBanners is off.
router.get('/public', bannerController.getPublicBanners);

// Admin panel: authenticate -> authorize -> checkPermission -> requireFeature -> validate.
const admin = (action) => {
    try {
        return [
            authenticate,
            authorize(USER_ROLES.VENDOR),
            checkPermission(MODULES.BANNERS.code, action),
            requireFeature(FEATURE_FLAGS.BANNER)
        ];
    } catch (error) {
        throw error;
    }
};
const idParam = validate(bannerIdParamSchema, 'params');

router.get('/summary', ...admin(ACTIONS.VIEW), bannerController.getSummary);
router.get('/lookup', ...admin(ACTIONS.VIEW), validate(lookupBannersQuerySchema, 'query'), bannerController.lookupBanners);
router.get('/precedence-preview', ...admin(ACTIONS.VIEW), validate(previewPrecedenceQuerySchema, 'query'), bannerController.previewPrecedence);
router.get('/', ...admin(ACTIONS.VIEW), validate(listBannersQuerySchema, 'query'), bannerController.listBanners);
router.get('/:bannerId', ...admin(ACTIONS.VIEW), idParam, bannerController.getBanner);
router.post('/', ...admin(ACTIONS.CREATE), validate(createBannerSchema, 'body'), bannerController.createBanner);
router.put('/:bannerId', ...admin(ACTIONS.UPDATE), idParam, validate(updateBannerSchema, 'body'), bannerController.updateBanner);
router.patch('/:bannerId/default', ...admin(ACTIONS.UPDATE), idParam, bannerController.makeDefault);
router.patch('/:bannerId/status', ...admin(ACTIONS.UPDATE), idParam, validate(changeStatusSchema, 'body'), bannerController.changeBannerStatus);
router.patch('/:bannerId/precedence', ...admin(ACTIONS.UPDATE), idParam, validate(changePrecedenceSchema, 'body'), bannerController.changeBannerPrecedence);
router.delete('/:bannerId', ...admin(ACTIONS.DELETE), idParam, validate(deleteBannerQuerySchema, 'query'), bannerController.deleteBanner);

module.exports = router;
