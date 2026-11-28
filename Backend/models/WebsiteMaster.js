const mongoose = require('mongoose');
const { auditFields } = require('./common/baseFields');
const { featureFlagFields } = require('./common/featureFlagFields');
const { STORAGE_PROVIDER_VALUES } = require('../constants/storageConstants');
const { IMAGE_FORMATS, VIDEO_FORMATS, FILE_FORMATS } = require('../constants/mediaConstants');

// A list with no repeated values.
const hasUniqueItems = (values) => {
    try {
        return !Array.isArray(values) || new Set(values).size === values.length;
    } catch (error) {
        throw error;
    }
};

// Platform-wide switches, set by the platform owner. A single document for
// the whole platform, so no vendorId. A feature that is OFF here is off for
// every vendor, whatever their CompanyMaster says.
//
// Feature flags come from constants/featureConstants.js - add new ones there,
// and they appear here and in CompanyMaster with the same name.
const websiteMasterSchema = new mongoose.Schema({
    ...featureFlagFields,

    // =========================================================================
    // Images
    // =========================================================================
    // The platform's own storage provider for images (account from .env).
    // Used for a vendor whose CompanyMaster.imageService is null, and for
    // EVERY vendor while enforceMainImageService is true. null + vendor has
    // none = image uploads are refused.
    mainImageService: {
        type: String,
        enum: [...STORAGE_PROVIDER_VALUES, null],
        default: null
    },
    // true = every vendor's images go to mainImageService.
    enforceMainImageService: {
        type: Boolean,
        default: false
    },
    // Largest image any vendor may upload, in MB. A module's own limit in
    // CompanyMaster can only be lower. Images are held in RAM while they are
    // optimised, so this protects the server's memory.
    maxImageSizeMB: {
        type: Number,
        min: 0.1,
        max: 100,
        default: 20
    },
    // Image formats every vendor may upload. Empty = all of them.
    imageFormatAllowed: {
        type: [{ type: String, enum: Object.values(IMAGE_FORMATS), lowercase: true, trim: true }],
        default: [],
        validate: { validator: hasUniqueItems, message: 'imageFormatAllowed must not contain the same format twice.' }
    },

    // =========================================================================
    // Videos
    // =========================================================================
    // Same as the image fields above, for videos.
    mainVideoService: {
        type: String,
        enum: [...STORAGE_PROVIDER_VALUES, null],
        default: null
    },
    enforceMainVideoService: {
        type: Boolean,
        default: false
    },
    // Largest video any vendor may upload, in MB (1 GB = 1024). Videos are
    // streamed to a temporary file, so this protects the server's disk.
    maxVideoSizeMB: {
        type: Number,
        min: 0.1,
        max: 2048,
        default: 200
    },
    videoFormatAllowed: {
        type: [{ type: String, enum: Object.values(VIDEO_FORMATS), lowercase: true, trim: true }],
        default: [],
        validate: { validator: hasUniqueItems, message: 'videoFormatAllowed must not contain the same format twice.' }
    },

    // =========================================================================
    // Files (documents)
    // =========================================================================
    // Same as the image fields above, for files.
    mainFileService: {
        type: String,
        enum: [...STORAGE_PROVIDER_VALUES, null],
        default: null
    },
    enforceMainFileService: {
        type: Boolean,
        default: false
    },
    // Largest file any vendor may upload, in MB.
    maxFileSizeMB: {
        type: Number,
        min: 0.1,
        max: 500,
        default: 25
    },
    fileFormatAllowed: {
        type: [{ type: String, enum: Object.values(FILE_FORMATS), lowercase: true, trim: true }],
        default: [],
        validate: { validator: hasUniqueItems, message: 'fileFormatAllowed must not contain the same format twice.' }
    },

    // =========================================================================
    // Announcements
    // =========================================================================
    // The most characters any vendor's announcement may have. Counted as the
    // visitor sees them - HTML tags are not counted and an emoji counts as
    // one character (see utils/richText.js).
    numberOfCharsAllowedInTitle: {
        type: Number,
        default: 300,
        min: 1,
        max: 10000
    },
    numberOfCharsAllowedInContent: {
        type: Number,
        default: 300,
        min: 1,
        max: 10000
    },

    // =========================================================================
    // Banners
    // =========================================================================
    // The most characters any vendor's banner title may have (an emoji
    // counts as one).
    numberOfCharsAllowedInBannerTitle: {
        type: Number,
        default: 300,
        min: 1,
        max: 10000
    },

    ...auditFields
}, {
    timestamps: true
});

module.exports = mongoose.model('WebsiteMaster', websiteMasterSchema);
