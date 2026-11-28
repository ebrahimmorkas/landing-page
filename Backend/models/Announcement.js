const mongoose = require('mongoose');
const { vendorIdField, auditFields } = require('./common/baseFields');
const { NOT_DELETED_STATUSES } = require('../constants/statusConstants');
const { ANNOUNCEMENT_LIMITS } = require('../constants/announcementConstants');

// A message the vendor shows on their website (Announcements module).
// Rules - all enforced in services/announcementService.js:
//   - Exactly one non-deleted announcement per vendor is the default
//     (isDefault). The first one created always becomes it. The default can't
//     be deleted until another one is chosen in its place.
//   - Shown when status is A and now is inside [startDate, endDate). No
//     startDate = from now on, no endDate = never expires. The default
//     ignores its endDate (it keeps showing), but waits for its startDate.
//   - Shown in `precedence` order, 1 first. Numbers are 1..N with no gaps
//     among the non-deleted announcements (common.js precedence helpers).
//   - title / content length limits come from WebsiteMaster
//     (numberOfCharsAllowedInTitle / numberOfCharsAllowedInContent), counted
//     as the visitor sees them. The maxlength below is only a hard cap on the
//     stored string (HTML tags included).
const announcementSchema = new mongoose.Schema({
    ...vendorIdField,

    // Plain text; emojis allowed.
    title: {
        type: String,
        required: true,
        trim: true,
        maxlength: ANNOUNCEMENT_LIMITS.TITLE_MAX_STORED_LENGTH
    },
    // Rich text (HTML), sanitized before it is saved (utils/richText.js).
    content: {
        type: String,
        required: true,
        maxlength: ANNOUNCEMENT_LIMITS.CONTENT_MAX_STORED_LENGTH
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

// Admin list (status filter, precedence order), the count for the plan limit,
// the precedence shifts and the public list (status A, precedence order).
announcementSchema.index({ vendorId: 1, status: 1, precedence: 1 });
// At most one default per vendor among the non-deleted announcements.
announcementSchema.index(
    { vendorId: 1 },
    {
        unique: true,
        name: 'vendorId_1_isDefault_unique',
        partialFilterExpression: { isDefault: true, status: { $in: NOT_DELETED_STATUSES } }
    }
);

module.exports = mongoose.model('Announcement', announcementSchema);
