const Joi = require('joi');
const { STATUS } = require('../../constants/statusConstants');
const { PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH } = require('../../constants/authConstants');
const { PAGINATION } = require('../../constants/paginationConstants');
const { LAYOUT_LIMITS, INTERNAL_LINK_PATTERN, EXTERNAL_LINK_SCHEMES } = require('../../constants/layoutConstants');

const objectId = () => {
    try {
        return Joi.string().hex().length(24);
    } catch (error) {
        throw error;
    }
};

const idParamSchema = (paramName, label) => {
    try {
        return Joi.object({ [paramName]: objectId().required().label(label) });
    } catch (error) {
        throw error;
    }
};

const vendorIdParamSchema = idParamSchema('vendorId', 'Vendor id');
const roleIdParamSchema = idParamSchema('roleId', 'Role id');
const userIdParamSchema = idParamSchema('userId', 'User id');

// Activate / deactivate. Deleting has its own DELETE route.
const changeStatusSchema = Joi.object({
    status: Joi.string().valid(STATUS.ACTIVE, STATUS.INACTIVE).required().label('Status')
});

// ?page=&limit= on every list route. Spread into a module's own query schema
// when it has more filters: Joi.object({ ...paginationFields, search }).
const paginationFields = {
    page: Joi.number().integer().min(1).max(100000).default(PAGINATION.DEFAULT_PAGE).label('Page'),
    limit: Joi.number().integer().min(1).max(PAGINATION.MAX_PAGE_SIZE).default(PAGINATION.DEFAULT_PAGE_SIZE).label('Page size')
};
const paginationQuerySchema = Joi.object(paginationFields);

// Shared field rules for accounts.
const personName = Joi.string().trim().min(2).max(100).label('Name');
const email = Joi.string().trim().lowercase().email().max(254).label('Email');
// Digits with an optional leading +, 7-15 digits (E.164 length).
const phone = Joi.string().trim().pattern(/^\+?[0-9]{7,15}$/).message('Phone number must be 7-15 digits, optionally starting with +').label('Phone number');
const password = Joi.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH).label('Password');

// Where a website link goes: a page / section of the vendor's website
// ('/about', '/about#team', '#team') or a full address (https://, mailto:,
// tel:). Whether the page / section exists is checked against the layout in
// the service (pageContentService) or by apply-layout.
const linkHref = Joi.alternatives().try(
    Joi.string().trim().max(LAYOUT_LIMITS.LINK_HREF_MAX).pattern(INTERNAL_LINK_PATTERN),
    Joi.string().trim().max(LAYOUT_LIMITS.LINK_HREF_MAX).uri({ scheme: [...EXTERNAL_LINK_SCHEMES] })
).messages({
    'alternatives.match': '{#label} must be a page of the website (e.g. /about or /about#team) or a full address (https://..., mailto:..., tel:...)'
}).label('Link');

// A labelled link: { label, href, newTab }.
const link = (label = 'Link') => {
    try {
        return Joi.object({
            label: Joi.string().trim().min(1).max(LAYOUT_LIMITS.LINK_LABEL_MAX).required().label(`${label} text`),
            href: linkHref.required().label(`${label} address`),
            newTab: Joi.boolean().strict().default(false).label(`${label}: open in a new tab`)
        }).label(label);
    } catch (error) {
        throw error;
    }
};

module.exports = {
    objectId,
    idParamSchema,
    vendorIdParamSchema,
    roleIdParamSchema,
    userIdParamSchema,
    changeStatusSchema,
    paginationFields,
    paginationQuerySchema,
    personName,
    email,
    phone,
    password,
    linkHref,
    link
};
