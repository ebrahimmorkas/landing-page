const express = require('express');
const siteController = require('../controllers/siteController');
const router = express.Router();

// Mounted behind vendorDetection + ensureVendorDataCached (server.js).

// Public - the website loads this once when it opens: layout, company
// details and section content. No login, no input to validate.
router.get('/public', siteController.getPublicSite);

module.exports = router;
