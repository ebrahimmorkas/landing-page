const Joi = require('joi');
const { FEATURE_FLAG_VALUES } = require('../../constants/featureConstants');

// One optional boolean per feature switch - shared by WebsiteMaster and
// CompanyMaster so both always accept the same flags.
const featureFlagFields = Object.fromEntries(
    FEATURE_FLAG_VALUES.map((flag) => [flag, Joi.boolean().label(flag)])
);

module.exports = { featureFlagFields };
