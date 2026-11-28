const express = require('express');
const announcementController = require('../controllers/announcementController');
const {
    announcementIdParamSchema,
    createAnnouncementSchema,
    updateAnnouncementSchema,
    changePrecedenceSchema,
    deleteAnnouncementQuerySchema,
    listAnnouncementsQuerySchema,
    lookupAnnouncementsQuerySchema,
    previewPrecedenceQuerySchema
} = require('../middlewares/validations/announcementValidations');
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

// Public - what the website shows. No login. Returns an empty list (without
// reading the database) when the feature or the vendor's showAnnouncements is off.
router.get('/public', announcementController.getPublicAnnouncements);

// Admin panel: authenticate -> authorize -> checkPermission -> requireFeature -> validate.
const admin = (action) => {
    try {
        return [
            authenticate,
            authorize(USER_ROLES.VENDOR),
            checkPermission(MODULES.ANNOUNCEMENTS.code, action),
            requireFeature(FEATURE_FLAGS.ANNOUNCEMENT)
        ];
    } catch (error) {
        throw error;
    }
};
const idParam = validate(announcementIdParamSchema, 'params');

router.get('/summary', ...admin(ACTIONS.VIEW), announcementController.getSummary);
router.get('/lookup', ...admin(ACTIONS.VIEW), validate(lookupAnnouncementsQuerySchema, 'query'), announcementController.lookupAnnouncements);
router.get('/precedence-preview', ...admin(ACTIONS.VIEW), validate(previewPrecedenceQuerySchema, 'query'), announcementController.previewPrecedence);
router.get('/', ...admin(ACTIONS.VIEW), validate(listAnnouncementsQuerySchema, 'query'), announcementController.listAnnouncements);
router.get('/:announcementId', ...admin(ACTIONS.VIEW), idParam, announcementController.getAnnouncement);
router.post('/', ...admin(ACTIONS.CREATE), validate(createAnnouncementSchema, 'body'), announcementController.createAnnouncement);
router.put('/:announcementId', ...admin(ACTIONS.UPDATE), idParam, validate(updateAnnouncementSchema, 'body'), announcementController.updateAnnouncement);
router.patch('/:announcementId/default', ...admin(ACTIONS.UPDATE), idParam, announcementController.makeDefault);
router.patch('/:announcementId/status', ...admin(ACTIONS.UPDATE), idParam, validate(changeStatusSchema, 'body'), announcementController.changeAnnouncementStatus);
router.patch('/:announcementId/precedence', ...admin(ACTIONS.UPDATE), idParam, validate(changePrecedenceSchema, 'body'), announcementController.changeAnnouncementPrecedence);
router.delete('/:announcementId', ...admin(ACTIONS.DELETE), idParam, validate(deleteAnnouncementQuerySchema, 'query'), announcementController.deleteAnnouncement);

module.exports = router;
