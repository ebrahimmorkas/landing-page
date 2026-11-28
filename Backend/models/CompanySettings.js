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
    // The logo: a MediaAsset image of module 'companyLogo' (uploaded through
    // /api/media/image/companyLogo). Reads populate it with the image's url.
    companyLogo: {
        type: mongoose.Types.ObjectId,
        ref: 'MediaAsset',
        default: null
    },
    // The vendor's own switch: show announcements on the website. Only has
    // an effect while the Announcement feature is ON in both masters.
    showAnnouncements: {
        type: Boolean,
        default: true
    },
    // The vendor's own switch: show banners on the website. Only has an
    // effect while the Banner feature is ON in both masters.
    showBanners: {
        type: Boolean,
        default: true
    },

    ...auditFields
}, {
    timestamps: true
});

module.exports = mongoose.model('CompanySettings', companySettingsSchema);
