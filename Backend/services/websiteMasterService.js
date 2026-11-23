const WebsiteMaster = require('../models/WebsiteMaster');
const redisService = require('./redisService');
const redisKeys = require('../utils/redisKeys');
const logger = require('../utils/logger');
const common = require('../utils/common');
const audit = require('../utils/audit');

const CACHE_TTL_SECONDS = 3600;

// The single global document from the DB (no cache). null when not created yet.
const findWebsiteMaster = async () => {
    try {
        return await WebsiteMaster.findOne(audit.notDeleted()).lean();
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

const clearCache = async () => {
    try {
        await redisService.del(redisKeys.websiteMaster());
    } catch (error) {
        throw error;
    }
};

const getWebsiteMaster = async () => {
    try {
        const websiteMaster = await fetchWebsiteMaster();
        if (!websiteMaster) {
            return common.returnResult(false, 404, 'Website master not found');
        }
        return common.returnResult(true, 200, 'Website master fetched successfully', { websiteMaster });
    } catch (error) {
        throw error;
    }
};

const createWebsiteMaster = async (data, actorId) => {
    try {
        const existing = await findWebsiteMaster();
        if (existing) {
            return common.returnResult(false, 409, 'Website master already exists. Update it instead.');
        }

        const created = await WebsiteMaster.create({
            ...data,
            ...audit.createAudit(actorId)
        });
        await clearCache();

        logger.logInfo(1, 0, 'Website master created', { websiteMasterId: created._id });
        return common.returnResult(true, 201, 'Website master created successfully', { websiteMaster: created.toObject() });
    } catch (error) {
        throw error;
    }
};

const updateWebsiteMaster = async (data, actorId) => {
    try {
        const updated = await WebsiteMaster.findOneAndUpdate(
            audit.notDeleted(),
            { $set: { ...data, ...audit.updateAudit(actorId) } },
            { returnDocument: 'after', runValidators: true }
        ).lean();

        if (!updated) {
            return common.returnResult(false, 404, 'Website master not found');
        }
        await clearCache();

        logger.logInfo(1, 0, 'Website master updated', { websiteMasterId: updated._id });
        return common.returnResult(true, 200, 'Website master updated successfully', { websiteMaster: updated });
    } catch (error) {
        throw error;
    }
};

module.exports = {
    fetchWebsiteMaster,
    getWebsiteMaster,
    createWebsiteMaster,
    updateWebsiteMaster
};
