const mongoose = require('mongoose');
const { vendorIdField, auditFields } = require('./common/baseFields');
const { featureFlagFields } = require('./common/featureFlagFields');
const { STORAGE_PROVIDER_VALUES } = require('../constants/storageConstants');
const { storageCredentialsSchema } = require('./common/storageCredentialsSchema');

// Never serialised, even if a query loads it on purpose.
const stripStorageCredentials = (doc, ret) => {
    try {
        delete ret.storageCredentials;
        return ret;
    } catch (error) {
        throw error;
    }
};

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

    // =========================================================================
    // Media storage
    // =========================================================================
    // Where this vendor's uploads of each type are stored, in the vendor's
    // OWN account (storageCredentials below). Each type may use a different
    // provider (e.g. images on S3, videos on Cloudinary, files on R2).
    // null = use WebsiteMaster.main<Type>Service (the platform's account).
    // Ignored while WebsiteMaster.enforceMain<Type>Service is true.
    imageService: {
        type: String,
        enum: [...STORAGE_PROVIDER_VALUES, null],
        default: null
    },
    videoService: {
        type: String,
        enum: [...STORAGE_PROVIDER_VALUES, null],
        default: null
    },
    fileService: {
        type: String,
        enum: [...STORAGE_PROVIDER_VALUES, null],
        default: null
    },

    // =========================================================================
    // Media size per module (in MB). null = up to WebsiteMaster.max<Type>SizeMB,
    // and never above it. Each module names its field in
    // constants/mediaConstants.js (sizeField).
    // =========================================================================
    // Largest company logo image this vendor may upload.
    sizeOfImageUploadAllowedInCompanyLogo: {
        type: Number,
        min: 0.1,
        default: null
    },
    // Largest banner image / banner video this vendor may upload.
    sizeOfImageUploadAllowedInBanner: {
        type: Number,
        min: 0.1,
        default: null
    },
    sizeOfVideoUploadAllowedInBanner: {
        type: Number,
        min: 0.1,
        default: null
    },
    // Largest page content image (Hero, Card...) this vendor may upload.
    sizeOfImageUploadAllowedInPageContent: {
        type: Number,
        min: 0.1,
        default: null
    },

    // =========================================================================
    // Announcements
    // =========================================================================
    // Announcements this vendor may keep (active + inactive; deleted ones
    // don't count). 0 = none can be created.
    numberOfAnnouncementsAllowed: {
        type: Number,
        default: 5,
        min: 0,
        max: 10000
    },

    // =========================================================================
    // Banners
    // =========================================================================
    // Banners this vendor may keep, image and video together (active +
    // inactive; deleted ones don't count). 0 = none can be created.
    numberOfBannersAllowed: {
        type: Number,
        default: 5,
        min: 0,
        max: 10000
    },
    // true = banners may use a video instead of an image. Turned off later =
    // the vendor's video banners are no longer shown on the website; in the
    // admin panel they show as inactive and can only be deleted.
    isVideoUploadAllowedInBanner: {
        type: Boolean,
        default: false
    },
    // How many banners may be video banners (counted like
    // numberOfBannersAllowed). Only used while isVideoUploadAllowedInBanner.
    numberOfVideosAllowedInBanner: {
        type: Number,
        default: 1,
        min: 0,
        max: 10000
    },

    // The vendor's own provider accounts, shared by all three media types.
    // select: false - never loaded unless a query asks for it, so it never
    // reaches the Redis cache or req.companyMasterData.
    storageCredentials: {
        type: storageCredentialsSchema,
        default: undefined,
        select: false
    },

    ...auditFields
}, {
    timestamps: true,
    toJSON: { transform: stripStorageCredentials },
    toObject: { transform: stripStorageCredentials }
});

module.exports = mongoose.model('CompanyMaster', companyMasterSchema);
