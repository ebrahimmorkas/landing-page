const Joi = require('joi');
const { STATUS } = require('../../constants/statusConstants');
const { PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH } = require('../../constants/authConstants');
const { PAGINATION } = require('../../constants/paginationConstants');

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
    password
};
