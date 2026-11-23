const mongoose = require('mongoose');
const { vendorIdField, auditFields } = require('./common/baseFields');

// Set by the vendor themselves: their company details and how their landing
// page looks. One non-deleted document per vendor - enforced in
// services/companySettingsService.js.
const companySettingsSchema = new mongoose.Schema({
    ...vendorIdField,

    companyName: {
        type: String,
        required: true,
        trim: true,
        maxlength: 150
    },
    // Public URL of the logo. Becomes an uploaded asset once uploads exist.
    companyLogo: {
        type: String,
        trim: true,
        default: null
    },

    ...auditFields
}, {
    timestamps: true
});

module.exports = mongoose.model('CompanySettings', companySettingsSchema);
