const Joi = require('joi');
const { objectId, idParamSchema, paginationFields } = require('./commonValidations');
const { STATUS } = require('../../constants/statusConstants');
const { ANNOUNCEMENT_LIMITS } = require('../../constants/announcementConstants');

// The per-platform length limits (WebsiteMaster.numberOfCharsAllowedIn*) and
// the plan limit (CompanyMaster.numberOfAnnouncementsAllowed) depend on the
// database, so announcementService checks them. Joi only rejects what can
// never be valid.

const announcementIdParamSchema = idParamSchema('announcementId', 'Announcement id');

// Plain text, emojis allowed. Must have something other than spaces.
const title = Joi.string().trim().min(1).max(ANNOUNCEMENT_LIMITS.TITLE_MAX_STORED_LENGTH)
    .label('Title')
    .messages({ 'string.max': 'Title is too long.' });

// Rich text (HTML). Sanitized and its visible length checked by the service.
const content = Joi.string().trim().min(1).max(ANNOUNCEMENT_LIMITS.CONTENT_MAX_STORED_LENGTH)
    .label('Content')
    .messages({ 'string.max': 'Content is too long.' });

// ISO 8601 with a timezone (the admin panel sends UTC, e.g. 2026-11-26T04:30:00.000Z).
// null = no start (shown at once) / no end (never expires). A start in the
// past is allowed; an end must be in the future.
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

// 1 = shown first. Clamped by the service to 1..N (N = number of announcements).
const precedence = Joi.number().integer().min(1).max(ANNOUNCEMENT_LIMITS.MAX_PRECEDENCE).label('Precedence');

const createAnnouncementSchema = Joi.object({
    title: title.required(),
    content: content.required(),
    startDate,
    endDate: endAfterStart,
    isDefault,
    // Optional: no precedence = placed last.
    precedence
});

// Partial update - send only what changes, but at least one field.
// isDefault: false is refused by the service when the announcement is the
// default (another one must be made default instead).
const updateAnnouncementSchema = Joi.object({
    title,
    content,
    startDate,
    endDate: endAfterStart,
    isDefault,
    precedence
}).min(1);

// Drag & drop / move up / move down.
const changePrecedenceSchema = Joi.object({
    precedence: precedence.required()
});

// Deleting the default needs the announcement that becomes the new default
// (when other announcements exist).
const deleteAnnouncementQuerySchema = Joi.object({
    newDefaultId: objectId().label('New default announcement')
});

const searchText = Joi.string().trim().max(ANNOUNCEMENT_LIMITS.SEARCH_MAX_LENGTH).allow('').label('Search');

const listAnnouncementsQuerySchema = Joi.object({
    ...paginationFields,
    status: Joi.string().valid(STATUS.ACTIVE, STATUS.INACTIVE).label('Status'),
    search: searchText
});

// "Pick another announcement" (new default) search.
const lookupAnnouncementsQuerySchema = Joi.object({
    search: searchText,
    excludeId: objectId().label('Excluded announcement'),
    limit: Joi.number().integer().min(1).max(ANNOUNCEMENT_LIMITS.LOOKUP_MAX_RESULTS)
        .default(ANNOUNCEMENT_LIMITS.LOOKUP_MAX_RESULTS).label('Limit')
});

// What saving a precedence would shift (for the confirmation dialog).
// announcementId = the announcement being edited; none = a new one.
const previewPrecedenceQuerySchema = Joi.object({
    precedence: precedence.required(),
    announcementId: objectId().label('Announcement id')
});

module.exports = {
    announcementIdParamSchema,
    createAnnouncementSchema,
    updateAnnouncementSchema,
    changePrecedenceSchema,
    deleteAnnouncementQuerySchema,
    listAnnouncementsQuerySchema,
    lookupAnnouncementsQuerySchema,
    previewPrecedenceQuerySchema
};
