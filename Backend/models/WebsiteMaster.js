const mongoose = require('mongoose');
const { auditFields } = require('./common/baseFields');
const { featureFlagFields } = require('./common/featureFlagFields');

// Platform-wide switches, set by the platform owner. A single document for
// the whole platform, so no vendorId. A feature that is OFF here is off for
// every vendor, whatever their CompanyMaster says.
//
// Feature flags come from constants/featureConstants.js - add new ones there,
// and they appear here and in CompanyMaster with the same name.
const websiteMasterSchema = new mongoose.Schema({
    ...featureFlagFields,

    ...auditFields
}, {
    timestamps: true
});

module.exports = mongoose.model('WebsiteMaster', websiteMasterSchema);
