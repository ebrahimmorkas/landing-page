const mongoose = require('mongoose');
const { vendorIdField, auditFields } = require('./common/baseFields');
const { featureFlagFields } = require('./common/featureFlagFields');

// Per-vendor entitlements, set by the platform owner (what the vendor has
// paid for). One non-deleted document per vendor - enforced in
// services/companyMasterService.js.
//
// A feature is ON for a vendor only when it is ON here AND in WebsiteMaster.
// Feature flags come from constants/featureConstants.js (same names as in
// WebsiteMaster).
const companyMasterSchema = new mongoose.Schema({
    ...vendorIdField,

    ...featureFlagFields,

    ...auditFields
}, {
    timestamps: true
});

module.exports = mongoose.model('CompanyMaster', companyMasterSchema);
