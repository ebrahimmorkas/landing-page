const Joi = require('joi');
const { featureFlagFields } = require('./featureFlagValidations');

const createWebsiteMasterSchema = Joi.object(featureFlagFields);
const updateWebsiteMasterSchema = Joi.object(featureFlagFields).min(1);

module.exports = {
    createWebsiteMasterSchema,
    updateWebsiteMasterSchema
};
