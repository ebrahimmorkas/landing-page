const mongoose = require('mongoose');
const { vendorIdField, auditFields } = require('./common/baseFields');
const { SOCIAL_NETWORKS, COMPANY_SETTINGS_LIMITS: LIMITS } = require('../constants/companySettingsConstants');

// One optional https URL per network.
const socialLinksSchema = new mongoose.Schema(
    Object.fromEntries(SOCIAL_NETWORKS.map((network) => [
        network,
        { type: String, trim: true, maxlength: LIMITS.SOCIAL_LINK_MAX, default: null }
    ])),
    { _id: false }
);

// Set by the vendor themselves: their company details and how their landing
// page looks. One non-deleted document per vendor - enforced in
// services/companySettingsService.js.
const companySettingsSchema = new mongoose.Schema({
    ...vendorIdField,

    companyName: {
        type: String,
        required: true,
        trim: true,
        maxlength: LIMITS.COMPANY_NAME_MAX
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

    // Contact details, shown by the website's Footer and Contact details
    // components. Each is optional (null = not shown).
    // Digits with an optional leading +.
    phone: {
        type: String,
        trim: true,
        maxlength: LIMITS.PHONE_MAX,
        default: null
    },
    email: {
        type: String,
        trim: true,
        lowercase: true,
        maxlength: LIMITS.EMAIL_MAX,
        default: null
    },
    // Same format as phone. The website links it to https://wa.me/<digits>.
    whatsapp: {
        type: String,
        trim: true,
        maxlength: LIMITS.PHONE_MAX,
        default: null
    },
    address: {
        type: String,
        trim: true,
        maxlength: LIMITS.ADDRESS_MAX,
        default: null
    },
    // Free text, e.g. "Mon-Sat 9:00-18:00".
    openingHours: {
        type: String,
        trim: true,
        maxlength: LIMITS.OPENING_HOURS_MAX,
        default: null
    },
    // Footer copyright line. null = "© <year> <companyName>".
    copyrightText: {
        type: String,
        trim: true,
        maxlength: LIMITS.COPYRIGHT_MAX,
        default: null
    },
    // The vendor's social pages (https URLs), shown as icons in the footer.
    socialLinks: {
        type: socialLinksSchema,
        default: () => ({})
    },

    ...auditFields
}, {
    timestamps: true
});

module.exports = mongoose.model('CompanySettings', companySettingsSchema);
