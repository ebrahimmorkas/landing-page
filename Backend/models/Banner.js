const mongoose = require('mongoose');
const { vendorIdField, auditFields } = require('./common/baseFields');
const { NOT_DELETED_STATUSES } = require('../constants/statusConstants');
const { BANNER_LIMITS, BANNER_MEDIA_TYPE_VALUES } = require('../constants/bannerConstants');

// A banner on the vendor's website (Banners module): a title plus one image
// or one video. Rules - all enforced in services/bannerService.js:
//   - Same default / schedule / precedence rules as Announcement: one
//     non-deleted default per vendor (a banner created while there is none
//     becomes it), the default ignores its endDate but waits for its
//     startDate, precedence 1..N without gaps.
//   - `media` is a MediaAsset of module bannerImage / bannerVideo (matching
//     mediaType), used by this banner only. Deleting the banner deletes it.
//   - Video banners need CompanyMaster.isVideoUploadAllowedInBanner. When it
//     is turned off they are not shown on the website and can only be
//     deleted (they still count towards the plan).
const bannerSchema = new mongoose.Schema({
    ...vendorIdField,

    // Plain text; emojis allowed. Length limit: WebsiteMaster.numberOfCharsAllowedInBannerTitle.
    title: {
        type: String,
        required: true,
        trim: true,
        maxlength: BANNER_LIMITS.TITLE_MAX_STORED_LENGTH
    },
    // What `media` is: image or video.
    mediaType: {
        type: String,
        enum: BANNER_MEDIA_TYPE_VALUES,
        required: true
    },
    media: {
        type: mongoose.Types.ObjectId,
        ref: 'MediaAsset',
        required: true
    },
    startDate: {
        type: Date,
        default: null
    },
    endDate: {
        type: Date,
        default: null
    },
    isDefault: {
        type: Boolean,
        default: false
    },
    precedence: {
        type: Number,
        required: true,
        min: 1,
        validate: {
            validator: Number.isInteger,
            message: 'Precedence must be a whole number.'
        }
    },

    ...auditFields
}, {
    timestamps: true
});

// Admin list (status filter, precedence order), the plan count, the
// precedence shifts and the public list (status A, precedence order).
bannerSchema.index({ vendorId: 1, status: 1, precedence: 1 });
// Counting video banners (numberOfVideosAllowedInBanner).
bannerSchema.index({ vendorId: 1, mediaType: 1, status: 1 });
// "Is this upload used by a banner?" (one banner per upload).
bannerSchema.index({ vendorId: 1, media: 1 });
// At most one default per vendor among the non-deleted banners.
bannerSchema.index(
    { vendorId: 1 },
    {
        unique: true,
        name: 'vendorId_1_isDefault_unique',
        partialFilterExpression: { isDefault: true, status: { $in: NOT_DELETED_STATUSES } }
    }
);

module.exports = mongoose.model('Banner', bannerSchema);
