const Joi = require('joi');
const { normalizeDomain } = require('../../utils/domain');

const name = Joi.string().trim().max(150).label('Vendor name');

const plainDomain = Joi.string().domain({ tlds: false });

// Accepts a pasted URL too ("https://www.Acme.com/") - it is normalized to
// "acme.com" first (utils/domain.js), then must be a valid domain.
const domain = Joi.string().trim().custom((value, helpers) => {
    try {
        const normalized = normalizeDomain(value);
        if (!normalized || plainDomain.validate(normalized).error) {
            return helpers.error('string.domain');
        }
        return normalized;
    } catch (error) {
        throw error;
    }
}).label('Domain');

// unique() runs after each item is normalized, so "acme.com" and
// "www.acme.com" in one list are rejected as duplicates.
const domains = Joi.array()
    .items(domain)
    .min(1)
    .unique()
    .label('Domains');

const createVendorSchema = Joi.object({
    name: name.required(),
    domains: domains.required()
});

// `domains`, when sent, replaces the whole list.
const updateVendorSchema = Joi.object({
    name,
    domains
}).min(1);

module.exports = {
    createVendorSchema,
    updateVendorSchema
};
