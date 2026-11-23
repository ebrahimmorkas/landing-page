const Joi = require('joi');

const companyName = Joi.string().trim().max(150).label('Company name');
const companyLogo = Joi.string().trim().uri({ scheme: ['http', 'https'] }).allow(null, '').label('Company logo');

const createCompanySettingsSchema = Joi.object({
    companyName: companyName.required(),
    companyLogo
});

// Partial update - send only what changes, but at least one field.
const updateCompanySettingsSchema = Joi.object({
    companyName,
    companyLogo
}).min(1);

module.exports = {
    createCompanySettingsSchema,
    updateCompanySettingsSchema
};
