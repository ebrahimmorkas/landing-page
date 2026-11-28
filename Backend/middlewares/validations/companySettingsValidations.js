const Joi = require('joi');
const { objectId } = require('./commonValidations');

const companyName = Joi.string().trim().max(150).label('Company name');
// The id of an image uploaded to /api/media/image/companyLogo; null removes the logo.
const companyLogo = objectId().allow(null).label('Company logo');
// Show the vendor's announcements on the website (default true).
const showAnnouncements = Joi.boolean().strict().label('Show announcements');
// Show the vendor's banners on the website (default true).
const showBanners = Joi.boolean().strict().label('Show banners');

const createCompanySettingsSchema = Joi.object({
    companyName: companyName.required(),
    companyLogo,
    showAnnouncements,
    showBanners
});

// Partial update - send only what changes, but at least one field.
const updateCompanySettingsSchema = Joi.object({
    companyName,
    companyLogo,
    showAnnouncements,
    showBanners
}).min(1);

module.exports = {
    createCompanySettingsSchema,
    updateCompanySettingsSchema
};
