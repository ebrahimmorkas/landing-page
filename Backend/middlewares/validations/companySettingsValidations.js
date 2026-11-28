const Joi = require('joi');
const { objectId, email, phone } = require('./commonValidations');
const { SOCIAL_NETWORKS, COMPANY_SETTINGS_LIMITS: LIMITS } = require('../../constants/companySettingsConstants');

const SOCIAL_LABELS = Object.freeze({
    facebook: 'Facebook link',
    instagram: 'Instagram link',
    x: 'X (Twitter) link',
    linkedin: 'LinkedIn link',
    youtube: 'YouTube link'
});

const companyName = Joi.string().trim().min(1).max(LIMITS.COMPANY_NAME_MAX).label('Company name');
// The id of an image uploaded to /api/media/image/companyLogo; null removes the logo.
const companyLogo = objectId().allow(null).label('Company logo');
// Show the vendor's announcements on the website (default true).
const showAnnouncements = Joi.boolean().strict().label('Show announcements');
// Show the vendor's banners on the website (default true).
const showBanners = Joi.boolean().strict().label('Show banners');

// Contact details: each optional, null clears it.
const contactPhone = phone.max(LIMITS.PHONE_MAX).allow(null).label('Phone number');
const contactEmail = email.max(LIMITS.EMAIL_MAX).allow(null).label('Email');
const whatsapp = phone.max(LIMITS.PHONE_MAX).allow(null).label('WhatsApp number');
const address = Joi.string().trim().min(1).max(LIMITS.ADDRESS_MAX).allow(null).label('Address');
const openingHours = Joi.string().trim().min(1).max(LIMITS.OPENING_HOURS_MAX).allow(null).label('Opening hours');
const copyrightText = Joi.string().trim().min(1).max(LIMITS.COPYRIGHT_MAX).allow(null).label('Copyright text');

// Every network may be sent; each is an https URL or null. The whole object
// is replaced on update, so send every link the vendor keeps.
const socialLinks = Joi.object(Object.fromEntries(SOCIAL_NETWORKS.map((network) => [
    network,
    Joi.string().trim().max(LIMITS.SOCIAL_LINK_MAX).uri({ scheme: ['https'] }).allow(null).label(SOCIAL_LABELS[network])
]))).label('Social links');

const fields = {
    companyLogo,
    showAnnouncements,
    showBanners,
    phone: contactPhone,
    email: contactEmail,
    whatsapp,
    address,
    openingHours,
    copyrightText,
    socialLinks
};

const createCompanySettingsSchema = Joi.object({
    companyName: companyName.required(),
    ...fields
});

// Partial update - send only what changes, but at least one field.
const updateCompanySettingsSchema = Joi.object({
    companyName,
    ...fields
}).min(1);

module.exports = {
    createCompanySettingsSchema,
    updateCompanySettingsSchema
};
