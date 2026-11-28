const express = require('express');
const companySettingsController = require('../controllers/companySettingsController');
const { createCompanySettingsSchema, updateCompanySettingsSchema } = require('../middlewares/validations/companySettingsValidations');
const { changeStatusSchema } = require('../middlewares/validations/commonValidations');
const validate = require('../middlewares/validate');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const checkPermission = require('../middlewares/checkPermission');
const { USER_ROLES } = require('../constants/authConstants');
const { MODULES, ACTIONS } = require('../constants/moduleConstants');
const router = express.Router();

// Mounted behind vendorDetection + ensureVendorDataCached (server.js).

// Public - what the landing page shows. No login needed.
router.get('/public', companySettingsController.getPublicCompanySettings);

// Admin panel - the owner, or an admin user whose role grants the action.
const admin = [authenticate, authorize(USER_ROLES.VENDOR)];
const can = (action) => {
    try {
        return checkPermission(MODULES.COMPANY_SETTINGS.code, action);
    } catch (error) {
        throw error;
    }
};

router.get('/summary', ...admin, can(ACTIONS.VIEW), companySettingsController.getSummary);
router.get('/', ...admin, can(ACTIONS.VIEW), companySettingsController.getCompanySettings);
router.post('/', ...admin, can(ACTIONS.CREATE), validate(createCompanySettingsSchema, 'body'), companySettingsController.createCompanySettings);
router.put('/', ...admin, can(ACTIONS.UPDATE), validate(updateCompanySettingsSchema, 'body'), companySettingsController.updateCompanySettings);
router.patch('/status', ...admin, can(ACTIONS.UPDATE), validate(changeStatusSchema, 'body'), companySettingsController.changeCompanySettingsStatus);
router.delete('/', ...admin, can(ACTIONS.DELETE), companySettingsController.deleteCompanySettings);

module.exports = router;
