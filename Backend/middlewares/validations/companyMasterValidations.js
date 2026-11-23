const Joi = require('joi');
const { featureFlagFields } = require('./featureFlagValidations');

const createCompanyMasterSchema = Joi.object(featureFlagFields);
const updateCompanyMasterSchema = Joi.object(featureFlagFields).min(1);

module.exports = {
    createCompanyMasterSchema,
    updateCompanyMasterSchema
};
