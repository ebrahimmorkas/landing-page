const User = require('../models/User');
const redisService = require('./redisService');
const redisKeys = require('../utils/redisKeys');
const audit = require('../utils/audit');

// Short on purpose: every change to an account clears its entry at once
// (clearAuthUserCache), the TTL is only a safety net for changes made
// directly in MongoDB.
const AUTH_USER_CACHE_TTL_SECONDS = 300;

// Only what authenticate and GET /api/auth/me need - never the password.
const AUTH_USER_FIELDS = 'vendorId role isOwner roleId name email phone status passwordChangedAt lastLoginAt';

const findAuthUser = async (vendorId, userId) => {
    try {
        return await User.findOne({ _id: userId, vendorId, ...audit.notDeleted() }).select(AUTH_USER_FIELDS).lean();
    } catch (error) {
        throw error;
    }
};

// The logged-in account (active or inactive - authenticate decides), cached.
// null when it doesn't exist or was deleted.
const fetchAuthUser = async (vendorId, userId) => {
    try {
        return await redisService.getOrSet(
            redisKeys.authUser(vendorId, userId),
            () => findAuthUser(vendorId, userId),
            AUTH_USER_CACHE_TTL_SECONDS
        );
    } catch (error) {
        throw error;
    }
};

// Call after every write to a User (status, role, password, profile, last login).
const clearAuthUserCache = async (vendorId, userId) => {
    try {
        await redisService.del(redisKeys.authUser(vendorId, userId));
    } catch (error) {
        throw error;
    }
};

module.exports = {
    fetchAuthUser,
    clearAuthUserCache
};
