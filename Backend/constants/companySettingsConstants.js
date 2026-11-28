// CompanySettings field limits, shared by the model and its Joi schemas.
// Frontend copy: Frontend/src/admin/pages/companySettings/companySettingsApi.js.

// CompanySettings.socialLinks keys (the website shows one icon per network).
const SOCIAL_NETWORKS = Object.freeze(['facebook', 'instagram', 'x', 'linkedin', 'youtube']);

const COMPANY_SETTINGS_LIMITS = Object.freeze({
    COMPANY_NAME_MAX: 150,
    PHONE_MAX: 16,
    EMAIL_MAX: 254,
    ADDRESS_MAX: 300,
    OPENING_HOURS_MAX: 200,
    COPYRIGHT_MAX: 150,
    SOCIAL_LINK_MAX: 300
});

module.exports = {
    SOCIAL_NETWORKS,
    COMPANY_SETTINGS_LIMITS
};
