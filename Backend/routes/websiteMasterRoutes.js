const express = require('express');
const websiteMasterController = require('../controllers/websiteMasterController');
const { createWebsiteMasterSchema, updateWebsiteMasterSchema } = require('../middlewares/validations/websiteMasterValidations');
const validate = require('../middlewares/validate');
const router = express.Router();

// Platform-owner routes.
// TODO: protect create/update with platform-owner auth before deploying.
router.get('/', websiteMasterController.getWebsiteMaster);
router.post('/', validate(createWebsiteMasterSchema, 'body'), websiteMasterController.createWebsiteMaster);
router.put('/', validate(updateWebsiteMasterSchema, 'body'), websiteMasterController.updateWebsiteMaster);

module.exports = router;
