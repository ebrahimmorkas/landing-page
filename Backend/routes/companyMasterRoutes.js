const express = require('express');
const companyMasterController = require('../controllers/companyMasterController');
const { createCompanyMasterSchema, updateCompanyMasterSchema } = require('../middlewares/validations/companyMasterValidations');
const { vendorIdParamSchema, changeStatusSchema } = require('../middlewares/validations/commonValidations');
const validate = require('../middlewares/validate');
const router = express.Router();

// Platform-owner routes - one CompanyMaster per vendor, addressed by :vendorId.
// TODO: protect every route here with platform-owner auth before deploying.
const vendorParam = validate(vendorIdParamSchema, 'params');

router.get('/:vendorId', vendorParam, companyMasterController.getCompanyMaster);
router.post('/:vendorId', vendorParam, validate(createCompanyMasterSchema, 'body'), companyMasterController.createCompanyMaster);
router.put('/:vendorId', vendorParam, validate(updateCompanyMasterSchema, 'body'), companyMasterController.updateCompanyMaster);
router.patch('/:vendorId/status', vendorParam, validate(changeStatusSchema, 'body'), companyMasterController.changeCompanyMasterStatus);
router.delete('/:vendorId', vendorParam, companyMasterController.deleteCompanyMaster);

module.exports = router;
