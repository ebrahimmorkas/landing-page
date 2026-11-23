const express = require('express');
const vendorController = require('../controllers/vendorController');
const { createVendorSchema, updateVendorSchema } = require('../middlewares/validations/vendorValidations');
const { vendorIdParamSchema, changeStatusSchema } = require('../middlewares/validations/commonValidations');
const validate = require('../middlewares/validate');
const router = express.Router();

// Platform-owner routes: add vendors and connect their domains.
// TODO: protect every route here with platform-owner auth before deploying.
const vendorParam = validate(vendorIdParamSchema, 'params');

router.get('/', vendorController.listVendors);
router.post('/', validate(createVendorSchema, 'body'), vendorController.createVendor);
router.get('/:vendorId', vendorParam, vendorController.getVendor);
router.put('/:vendorId', vendorParam, validate(updateVendorSchema, 'body'), vendorController.updateVendor);
router.patch('/:vendorId/status', vendorParam, validate(changeStatusSchema, 'body'), vendorController.changeVendorStatus);
router.delete('/:vendorId', vendorParam, vendorController.deleteVendor);

module.exports = router;
