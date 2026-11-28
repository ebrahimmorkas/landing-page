const Joi = require('joi');
const { objectId, idParamSchema, paginationFields } = require('./commonValidations');
const { STATUS } = require('../../constants/statusConstants');
const { BANNER_LIMITS, BANNER_MEDIA_TYPE_VALUES } = require('../../constants/bannerConstants');

// The title length (WebsiteMaster.numberOfCharsAllowedInBannerTitle), the
// plan limits (CompanyMaster.numberOfBannersAllowed, video switch and count)
// and whether the upload exists depend on the database, so bannerService
// checks them. Joi only rejects what can never be valid.

const bannerIdParamSchema = idParamSchema('bannerId', 'Banner id');

// Plain text, emojis allowed. Must have something other than spaces.
const title = Joi.string().trim().min(1).max(BANNER_LIMITS.TITLE_MAX_STORED_LENGTH)
    .label('Title')
    .messages({ 'string.max': 'Title is too long.' });

// What the banner shows: an image or a video, uploaded first through
// /api/media/image/bannerImage or /api/media/video/bannerVideo.
const mediaType = Joi.string().valid(...BANNER_MEDIA_TYPE_VALUES).label('Media type');
const media = objectId().label('Banner image or video');

// ISO 8601 with a timezone (the admin panel sends UTC). null = no start (shown
// at once) / no end (never expires). A start in the past is allowed; an end
// must be in the future.
const startDate = Joi.date().iso().allow(null).label('Start date');
const endDate = Joi.date().iso().greater('now').allow(null)
    .label('End date')
    .messages({ 'date.greater': 'End date must be in the future.' });

// End after start, when both are sent. When only one is sent on an update,
// the service checks it against the stored other one.
const endAfterStart = endDate.when('startDate', {
    is: Joi.date().required(),
    then: Joi.date().greater(Joi.ref('startDate')).messages({ 'date.greater': 'End date must be after the start date.' })
});

const isDefault = Joi.boolean().strict().label('Default');

// 1 = shown first. Clamped by the service to 1..N (N = number of banners).
const precedence = Joi.number().integer().min(1).max(BANNER_LIMITS.MAX_PRECEDENCE).label('Precedence');

const createBannerSchema = Joi.object({
    title: title.required(),
    mediaType: mediaType.required(),
    media: media.required(),
    startDate,
    endDate: endAfterStart,
    isDefault,
    // Optional: no precedence = placed last.
    precedence
});

// Partial update - send only what changes, but at least one field. A new
// upload is sent as mediaType + media together (a new file of the same type
// is replaced in place through /api/media and needs no change here).
// isDefault: false is refused by the service when the banner is the default.
const updateBannerSchema = Joi.object({
    title,
    mediaType,
    media,
    startDate,
    endDate: endAfterStart,
    isDefault,
    precedence
}).min(1).and('mediaType', 'media');

// Drag & drop / move up / move down.
const changePrecedenceSchema = Joi.object({
    precedence: precedence.required()
});

// Deleting the default needs the banner that becomes the new default (when
// another banner can take its place).
const deleteBannerQuerySchema = Joi.object({
    newDefaultId: objectId().label('New default banner')
});

const searchText = Joi.string().trim().max(BANNER_LIMITS.SEARCH_MAX_LENGTH).allow('').label('Search');

const listBannersQuerySchema = Joi.object({
    ...paginationFields,
    status: Joi.string().valid(STATUS.ACTIVE, STATUS.INACTIVE).label('Status'),
    search: searchText
});

// "Pick another banner" (new default) search.
const lookupBannersQuerySchema = Joi.object({
    search: searchText,
    excludeId: objectId().label('Excluded banner'),
    limit: Joi.number().integer().min(1).max(BANNER_LIMITS.LOOKUP_MAX_RESULTS)
        .default(BANNER_LIMITS.LOOKUP_MAX_RESULTS).label('Limit')
});

// What saving a precedence would shift (for the confirmation dialog).
// bannerId = the banner being edited; none = a new one.
const previewPrecedenceQuerySchema = Joi.object({
    precedence: precedence.required(),
    bannerId: objectId().label('Banner id')
});

module.exports = {
    bannerIdParamSchema,
    createBannerSchema,
    updateBannerSchema,
    changePrecedenceSchema,
    deleteBannerQuerySchema,
    listBannersQuerySchema,
    lookupBannersQuerySchema,
    previewPrecedenceQuerySchema
};
