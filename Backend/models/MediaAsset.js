const mongoose = require('mongoose');
const { vendorIdField, auditFields } = require('./common/baseFields');
const { STORAGE_PROVIDER_VALUES } = require('../constants/storageConstants');
const {
    MEDIA_TYPE_VALUES,
    MEDIA_TYPE_CONFIG,
    ALL_MEDIA_MODULE_KEYS,
    ORIGINAL_NAME_MAX_LENGTH
} = require('../constants/mediaConstants');

// One uploaded image, video or file. Records where the file is stored so it
// can always be deleted or replaced from the right account, even after the
// vendor's provider changes.
const mediaAssetSchema = new mongoose.Schema({
    ...vendorIdField,

    mediaType: {
        type: String,
        enum: MEDIA_TYPE_VALUES,
        required: true
    },
    // Which part of the app it belongs to (a module key of its media type in
    // constants/mediaConstants.js, e.g. companyLogo).
    module: {
        type: String,
        enum: ALL_MEDIA_MODULE_KEYS,
        required: true,
        validate: {
            validator: function isModuleOfType(value) {
                try {
                    // Only checked on save/create (this = the document).
                    const mediaType = typeof this?.get === 'function' ? this.get('mediaType') : null;
                    return !mediaType || Object.hasOwn(MEDIA_TYPE_CONFIG[mediaType]?.modules || {}, value);
                } catch (error) {
                    throw error;
                }
            },
            message: 'module does not belong to this media type.'
        }
    },
    // Provider that holds the file.
    provider: {
        type: String,
        enum: STORAGE_PROVIDER_VALUES,
        required: true
    },
    // Which account of that provider holds it (never a secret), e.g.
    // "cloudinary:<cloudName>", "aws:<region>:<bucket>", "r2:<accountId>:<bucket>",
    // "imagekit:<urlEndpoint>" or "local".
    storageAccount: {
        type: String,
        required: true,
        trim: true
    },
    // Public URL of the file.
    url: {
        type: String,
        required: true,
        trim: true
    },
    // What the provider needs to delete the file: Cloudinary public_id,
    // S3/R2 object key, ImageKit fileId, or the path under the local folder.
    key: {
        type: String,
        required: true,
        trim: true
    },
    // File name on the uploader's device. Shown in the admin panel only; for
    // files it is also the name a download is saved as (S3/R2).
    originalName: {
        type: String,
        trim: true,
        maxlength: ORIGINAL_NAME_MAX_LENGTH,
        default: null
    },
    // Of the stored file (images: always WebP).
    mimeType: {
        type: String,
        required: true
    },
    // Extension of the stored file (webp, mp4, pdf...).
    format: {
        type: String,
        required: true,
        lowercase: true,
        trim: true
    },
    // Bytes of the stored file.
    size: {
        type: Number,
        required: true,
        min: 0
    },
    // Images only (pixels of the stored file; one frame for an animation).
    // null for videos and files - videos are not inspected.
    width: {
        type: Number,
        min: 1,
        default: null
    },
    height: {
        type: Number,
        min: 1,
        default: null
    },
    // Size as uploaded, before optimisation (images only; videos and files are
    // stored as uploaded, so it equals size).
    originalSize: {
        type: Number,
        min: 0,
        default: null
    },

    ...auditFields
}, {
    timestamps: true
});

// Listing a module's uploads (newest first) and counting them for max<Type>Count.
mediaAssetSchema.index({ vendorId: 1, mediaType: 1, module: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('MediaAsset', mediaAssetSchema);
