const Vendor = require('../models/Vendor');
const redisService = require('./redisService');
const redisKeys = require('../utils/redisKeys');
const audit = require('../utils/audit');
const { normalizeDomain } = require('../utils/domain');

const CACHE_TTL_SECONDS = 3600;
// Unknown domains (bots sending random Host headers) are remembered briefly,
// so they don't reach MongoDB on every request. Short, so a domain the
// platform owner just added works within a minute (or at once with
// `npm run clear-cache -- --domain <domain>`).
const NOT_FOUND_CACHE_TTL_SECONDS = 60;
const NOT_FOUND_MARKER = Object.freeze({ notFound: true });

// Vendors are managed directly in MongoDB by the platform owner (there are no
// platform routes), so this service only reads them.

const findVendorByDomain = async (domain) => {
    try {
        return await Vendor.findOne({ domains: domain, ...audit.notDeleted() }).lean();
    } catch (error) {
        throw error;
    }
};

// Cached: domain -> non-deleted vendor (active OR inactive - the middleware
// decides what inactive means). An unknown domain is cached as "not found"
// for NOT_FOUND_CACHE_TTL_SECONDS. Used by vendorDetection on every request.
const fetchVendorByDomain = async (domain) => {
    try {
        const normalized = normalizeDomain(domain);
        if (!normalized) return null;

        const key = redisKeys.vendorByDomain(normalized);
        const cached = await redisService.get(key);
        if (cached) return cached.notFound ? null : cached;

        const vendor = await findVendorByDomain(normalized);
        await redisService.set(
            key,
            vendor || NOT_FOUND_MARKER,
            vendor ? CACHE_TTL_SECONDS : NOT_FOUND_CACHE_TTL_SECONDS
        );
        return vendor;
    } catch (error) {
        throw error;
    }
};

module.exports = {
    fetchVendorByDomain
};
