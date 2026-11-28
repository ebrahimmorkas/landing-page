const WebsiteMaster = require('../models/WebsiteMaster');
const redisService = require('./redisService');
const redisKeys = require('../utils/redisKeys');
const audit = require('../utils/audit');

const CACHE_TTL_SECONDS = 3600;

// WebsiteMaster is managed directly in MongoDB by the platform owner (there
// are no platform routes), so this service only reads it.

// The single global document from the DB (no cache). null when not created yet.
const findWebsiteMaster = async () => {
    try {
        return await WebsiteMaster.findOne(audit.notDeleted()).lean();
    } catch (error) {
        throw error;
    }
};

// What to cache and how - shared by fetchWebsiteMaster and the single MGET in
// featureAccessService.loadVendorData.
const cacheEntry = () => {
    try {
        return { key: redisKeys.websiteMaster(), fetch: findWebsiteMaster, ttl: CACHE_TTL_SECONDS };
    } catch (error) {
        throw error;
    }
};

// Cached read - used by every request that needs the global switches.
const fetchWebsiteMaster = async () => {
    try {
        return await redisService.getOrSet(redisKeys.websiteMaster(), findWebsiteMaster, CACHE_TTL_SECONDS);
    } catch (error) {
        throw error;
    }
};

module.exports = {
    cacheEntry,
    fetchWebsiteMaster
};
