const Announcement = require('../models/Announcement');
const redisService = require('./redisService');
const featureAccessService = require('./featureAccessService');
const redisKeys = require('../utils/redisKeys');
const logger = require('../utils/logger');
const common = require('../utils/common');
const audit = require('../utils/audit');
const { sanitizeRichText, countCharacters, countVisibleCharacters } = require('../utils/richText');
const { STATUS } = require('../constants/statusConstants');
const { FEATURE_FLAGS } = require('../constants/featureConstants');
const { ANNOUNCEMENT_LIMITS, PUBLIC_ANNOUNCEMENTS_MAX } = require('../constants/announcementConstants');

// The Announcements module. Rules (see models/Announcement.js):
//   - exactly one default among the non-deleted announcements; the first one
//     is always the default; the default is deleted only once another one
//     takes its place
//   - precedence 1..N, kept without gaps by the common.js precedence helpers
//   - the plan limit counts active + inactive (not deleted) announcements
// Every successful write clears the public cache.

const PUBLIC_CACHE_TTL_SECONDS = 3600;
// Used when a CompanyMaster / WebsiteMaster was created before these fields existed.
const DEFAULT_ANNOUNCEMENTS_ALLOWED = 5;
const DEFAULT_CHARS_ALLOWED = 300;

const OPTIONS = {
    label: 'Announcement',
    key: 'announcement',
    listKey: 'announcements',
    notFoundMessage: 'Announcement not found'
};
// What the admin list shows (content is only loaded when one is opened).
const LIST_FIELDS = '_id title startDate endDate isDefault precedence status updatedAt';
// What the edit form needs.
const DETAIL_FIELDS = '_id title content startDate endDate isDefault precedence status createdAt updatedAt';
// What the website needs.
const PUBLIC_FIELDS = '_id title content startDate endDate isDefault precedence';
const LOOKUP_FIELDS = '_id title startDate status precedence';

const NEED_NEW_DEFAULT = 'This is the default announcement. Choose another announcement to become the default before deleting it.';
const CANNOT_UNSET_DEFAULT = 'An announcement must stay the default until you make another announcement the default.';
const DEFAULT_CLASH = 'The default announcement was changed at the same time. Please refresh and try again.';

// --------------------------------------------------------------------------
// Helpers
// --------------------------------------------------------------------------

const clearPublicCache = async (vendorId) => {
    try {
        await redisService.del(redisKeys.publicAnnouncements(vendorId));
    } catch (error) {
        throw error;
    }
};

// Limits from WebsiteMaster (characters) and CompanyMaster (how many).
const getLimits = ({ websiteMaster, companyMaster }) => {
    try {
        const pick = (value, fallback) => (Number.isInteger(value) && value >= 0 ? value : fallback);
        return {
            titleChars: pick(websiteMaster?.numberOfCharsAllowedInTitle, DEFAULT_CHARS_ALLOWED),
            contentChars: pick(websiteMaster?.numberOfCharsAllowedInContent, DEFAULT_CHARS_ALLOWED),
            allowed: pick(companyMaster?.numberOfAnnouncementsAllowed, DEFAULT_ANNOUNCEMENTS_ALLOWED)
        };
    } catch (error) {
        throw error;
    }
};

const toDate = (value) => {
    try {
        return value ? new Date(value) : null;
    } catch (error) {
        throw error;
    }
};

// Checks title/content against the platform limits and returns the values to
// save (content sanitized). Only the fields present in `data` are checked, so
// an older announcement written under a higher limit can still be edited
// without re-sending its text.
const prepareText = (data, limits) => {
    try {
        const values = {};
        if (data.title !== undefined) {
            const length = countCharacters(data.title);
            if (length > limits.titleChars) {
                return { error: common.returnResult(false, 400, `Title can have at most ${limits.titleChars} characters (it has ${length}).`) };
            }
            values.title = data.title;
        }
        if (data.content !== undefined) {
            const content = sanitizeRichText(data.content);
            const length = countVisibleCharacters(content);
            if (length === 0) {
                return { error: common.returnResult(false, 400, 'Content is required.') };
            }
            if (length > limits.contentChars) {
                return { error: common.returnResult(false, 400, `Content can have at most ${limits.contentChars} characters (it has ${length}).`) };
            }
            if (content.length > ANNOUNCEMENT_LIMITS.CONTENT_MAX_STORED_LENGTH) {
                return { error: common.returnResult(false, 400, 'Content has too much formatting. Please simplify it.') };
            }
            values.content = content;
        }
        return { values };
    } catch (error) {
        throw error;
    }
};

// End must be after start - also when only one of them changes.
const checkDates = (startDate, endDate) => {
    try {
        if (startDate && endDate && new Date(endDate) <= new Date(startDate)) {
            return common.returnResult(false, 400, 'End date must be after the start date.');
        }
        return null;
    } catch (error) {
        throw error;
    }
};

const countUsed = async (vendorId) => {
    try {
        return await common.countPrecedence(Announcement, vendorId);
    } catch (error) {
        throw error;
    }
};

// Makes `announcementId` the vendor's only default. The old default is unset
// first (the unique index allows one default per vendor).
const switchDefault = async (vendorId, announcementId, actorId) => {
    try {
        await Announcement.updateMany(
            { vendorId, isDefault: true, _id: { $ne: announcementId }, ...audit.notDeleted() },
            { $set: { isDefault: false, ...audit.updateAudit(actorId) } }
        );
        const outcome = await Announcement.updateOne(
            { _id: announcementId, vendorId, ...audit.notDeleted() },
            { $set: { isDefault: true, ...audit.updateAudit(actorId) } }
        );
        return outcome.matchedCount > 0
            ? common.returnResult(true, 200, 'Default announcement changed')
            : common.returnResult(false, 404, OPTIONS.notFoundMessage);
    } catch (error) {
        if (common.isDuplicateKeyError(error)) return common.returnResult(false, 409, DEFAULT_CLASH);
        throw error;
    }
};

const fetchDetail = async (vendorId, announcementId) => {
    try {
        return await common.getByID(Announcement, announcementId, vendorId, { ...OPTIONS, select: DETAIL_FIELDS });
    } catch (error) {
        throw error;
    }
};

// Shown right now? Active, started, and not ended - the default ignores its
// end date (it keeps showing) but still waits for its start date.
const isLive = (announcement, now) => {
    try {
        const start = toDate(announcement.startDate);
        const end = toDate(announcement.endDate);
        if (start && start > now) return false;
        if (!announcement.isDefault && end && end <= now) return false;
        return true;
    } catch (error) {
        throw error;
    }
};

// --------------------------------------------------------------------------
// Admin panel
// --------------------------------------------------------------------------

// Header of the module page: plan usage (progress bar), limits for the form,
// and the current default.
const getSummary = async (vendorId, vendorConfig) => {
    try {
        const limits = getLimits(vendorConfig);
        const [used, active, defaultAnnouncement] = await Promise.all([
            countUsed(vendorId),
            Announcement.countDocuments({ vendorId, status: STATUS.ACTIVE }),
            Announcement.findOne({ vendorId, isDefault: true, ...audit.notDeleted() }).select(LOOKUP_FIELDS).lean()
        ]);

        return common.returnResult(true, 200, 'Announcement summary fetched successfully', {
            summary: {
                usedCount: used,
                activeCount: active,
                allowedCount: limits.allowed,
                titleCharsAllowed: limits.titleChars,
                contentCharsAllowed: limits.contentChars,
                defaultAnnouncement: defaultAnnouncement || null,
                // The vendor's own switch in Company Settings (default on).
                showAnnouncements: vendorConfig.companySettings?.showAnnouncements !== false
            }
        });
    } catch (error) {
        throw error;
    }
};

// One page, in precedence order. Optional status (A / I) and title search.
const listAnnouncements = async (vendorId, { page, limit, status, search } = {}) => {
    try {
        const filter = {};
        if (status) filter.status = status;
        if (search) filter.title = { $regex: common.escapeRegex(search), $options: 'i' };
        return await common.getAll(Announcement, filter, vendorId, {
            ...OPTIONS,
            page,
            limit,
            select: LIST_FIELDS,
            sort: { precedence: 1 }
        });
    } catch (error) {
        throw error;
    }
};

const getAnnouncement = async (vendorId, announcementId) => {
    try {
        return await fetchDetail(vendorId, announcementId);
    } catch (error) {
        throw error;
    }
};

// Small search list for "choose the new default" (never the whole collection).
const lookupAnnouncements = async (vendorId, { search, excludeId, limit } = {}) => {
    try {
        const filter = { vendorId, ...audit.notDeleted() };
        if (excludeId) filter._id = { $ne: excludeId };
        if (search) filter.title = { $regex: common.escapeRegex(search), $options: 'i' };

        const announcements = await Announcement.find(filter)
            .select(LOOKUP_FIELDS)
            .sort({ precedence: 1 })
            .limit(Math.min(limit || ANNOUNCEMENT_LIMITS.LOOKUP_MAX_RESULTS, ANNOUNCEMENT_LIMITS.LOOKUP_MAX_RESULTS))
            .lean();
        return common.returnResult(true, 200, 'Announcements fetched successfully', { announcements });
    } catch (error) {
        throw error;
    }
};

// What saving this precedence would shift - for the confirmation dialog.
const previewPrecedence = async (vendorId, { precedence, announcementId }) => {
    try {
        const result = await common.previewPrecedence(Announcement, vendorId, announcementId || null, precedence, OPTIONS);
        if (!result.isSuccess) return result;
        return common.returnResult(true, 200, result.message, { preview: result.meta });
    } catch (error) {
        throw error;
    }
};

const createAnnouncement = async (vendorId, data, actorId, vendorConfig) => {
    try {
        const limits = getLimits(vendorConfig);
        const used = await countUsed(vendorId);
        if (used >= limits.allowed) {
            return common.returnResult(false, 409, limits.allowed === 0
                ? 'Your plan does not include any announcements.'
                : `You have used all ${limits.allowed} announcements in your plan. Delete one to create another.`);
        }

        const { values, error } = prepareText(data, limits);
        if (error) return error;

        // The first announcement is always the default.
        const isFirst = used === 0;
        const precedence = await common.makeRoomAtPrecedence(Announcement, vendorId, data.precedence, actorId);

        let created;
        try {
            created = await Announcement.create({
                vendorId,
                title: values.title,
                content: values.content,
                startDate: data.startDate || null,
                endDate: data.endDate || null,
                isDefault: isFirst,
                precedence,
                ...audit.createAudit(actorId)
            });
        } catch (createError) {
            // Two "first" announcements created at the same moment. Undo the
            // room made at `precedence` (nothing was saved there).
            if (common.isDuplicateKeyError(createError)) {
                await common.closePrecedenceGap(Announcement, vendorId, precedence, actorId);
                return common.returnResult(false, 409, DEFAULT_CLASH);
            }
            throw createError;
        }

        if (data.isDefault === true && !isFirst) {
            const switched = await switchDefault(vendorId, created._id, actorId);
            if (!switched.isSuccess) {
                logger.logWarning('Announcement created but could not be made the default', { vendorId, announcementId: created._id });
            }
        }
        await clearPublicCache(vendorId);

        logger.logInfo(1, 0, 'Announcement created', { vendorId, announcementId: created._id });
        const result = await fetchDetail(vendorId, created._id);
        return common.returnResult(true, 201, 'Announcement created successfully', result.meta);
    } catch (error) {
        throw error;
    }
};

const updateAnnouncement = async (vendorId, announcementId, data, actorId, vendorConfig) => {
    try {
        const current = await Announcement.findOne({ _id: announcementId, vendorId, ...audit.notDeleted() })
            .select('startDate endDate isDefault precedence')
            .lean();
        if (!current) return common.returnResult(false, 404, OPTIONS.notFoundMessage);

        if (data.isDefault === false && current.isDefault) {
            return common.returnResult(false, 400, CANNOT_UNSET_DEFAULT);
        }

        const { values, error } = prepareText(data, getLimits(vendorConfig));
        if (error) return error;

        const startDate = data.startDate !== undefined ? data.startDate : current.startDate;
        const endDate = data.endDate !== undefined ? data.endDate : current.endDate;
        const dateError = checkDates(startDate, endDate);
        if (dateError) return dateError;

        const set = { ...values };
        if (data.startDate !== undefined) set.startDate = data.startDate || null;
        if (data.endDate !== undefined) set.endDate = data.endDate || null;

        if (Object.keys(set).length) {
            const updated = await common.updateById(Announcement, announcementId, set, actorId, vendorId, { ...OPTIONS, select: '_id' });
            if (!updated.isSuccess) return updated;
        }
        if (data.precedence !== undefined && data.precedence !== current.precedence) {
            const moved = await common.moveToPrecedence(Announcement, vendorId, announcementId, data.precedence, actorId, OPTIONS);
            if (!moved.isSuccess) return moved;
        }
        if (data.isDefault === true && !current.isDefault) {
            const switched = await switchDefault(vendorId, announcementId, actorId);
            if (!switched.isSuccess) return switched;
        }
        await clearPublicCache(vendorId);

        logger.logInfo(1, 0, 'Announcement updated', { vendorId, announcementId });
        const result = await fetchDetail(vendorId, announcementId);
        return common.returnResult(true, 200, 'Announcement updated successfully', result.meta);
    } catch (error) {
        throw error;
    }
};

const makeDefault = async (vendorId, announcementId, actorId) => {
    try {
        const result = await switchDefault(vendorId, announcementId, actorId);
        if (!result.isSuccess) return result;
        await clearPublicCache(vendorId);

        logger.logInfo(1, 0, 'Default announcement changed', { vendorId, announcementId });
        return common.returnResult(true, 200, 'Default announcement changed successfully');
    } catch (error) {
        throw error;
    }
};

// Active = shown on the website, inactive = hidden but kept (still counts in
// the plan). The default may be hidden too - it stays the default.
const changeAnnouncementStatus = async (vendorId, announcementId, status, actorId) => {
    try {
        const changeStatus = status === STATUS.ACTIVE ? common.setActiveStatusToTrue : common.setActiveStatusToFalse;
        const result = await changeStatus(Announcement, announcementId, actorId, vendorId, { ...OPTIONS, select: LIST_FIELDS });
        if (!result.isSuccess) return result;
        await clearPublicCache(vendorId);

        logger.logInfo(1, 0, 'Announcement status changed', { vendorId, announcementId, status });
        return result;
    } catch (error) {
        throw error;
    }
};

// Drag & drop / move up / move down. The others shift to make room.
const changeAnnouncementPrecedence = async (vendorId, announcementId, precedence, actorId) => {
    try {
        const result = await common.moveToPrecedence(Announcement, vendorId, announcementId, precedence, actorId, OPTIONS);
        if (!result.isSuccess) return result;
        await clearPublicCache(vendorId);

        logger.logInfo(1, 0, 'Announcement order changed', { vendorId, announcementId, precedence: result.meta.precedence });
        return common.returnResult(true, 200, 'Order updated successfully', { precedence: result.meta.precedence });
    } catch (error) {
        throw error;
    }
};

// Soft delete. Deleting the default needs newDefaultId (unless it is the
// last announcement). The announcements after it move up one place.
const deleteAnnouncement = async (vendorId, announcementId, newDefaultId, actorId) => {
    try {
        const current = await Announcement.findOne({ _id: announcementId, vendorId, ...audit.notDeleted() })
            .select('isDefault precedence')
            .lean();
        if (!current) return common.returnResult(false, 404, OPTIONS.notFoundMessage);

        if (current.isDefault) {
            const others = (await countUsed(vendorId)) - 1;
            if (others > 0) {
                if (!newDefaultId) return common.returnResult(false, 409, NEED_NEW_DEFAULT);
                if (String(newDefaultId) === String(announcementId)) {
                    return common.returnResult(false, 400, 'Choose a different announcement to become the default.');
                }
                const exists = await Announcement.exists({ _id: newDefaultId, vendorId, ...audit.notDeleted() });
                if (!exists) return common.returnResult(false, 400, 'The announcement chosen as the new default was not found.');
            }
        }

        const result = await common.softDelete(Announcement, announcementId, actorId, vendorId, {
            ...OPTIONS,
            select: '_id',
            // A deleted announcement is never the default.
            set: { isDefault: false }
        });
        if (!result.isSuccess) return result;

        const [switched] = await Promise.all([
            current.isDefault && newDefaultId ? switchDefault(vendorId, newDefaultId, actorId) : null,
            common.closePrecedenceGap(Announcement, vendorId, current.precedence, actorId)
        ]);
        if (switched && !switched.isSuccess) {
            logger.logWarning('Default announcement deleted but the new default could not be set', { vendorId, announcementId, newDefaultId });
        }
        await clearPublicCache(vendorId);

        logger.logInfo(1, 0, 'Announcement deleted', { vendorId, announcementId, newDefaultId: newDefaultId || null });
        return common.returnResult(true, 200, 'Announcement deleted successfully');
    } catch (error) {
        throw error;
    }
};

// --------------------------------------------------------------------------
// Public website
// --------------------------------------------------------------------------

// The vendor's active announcements (cached). Dates are checked per request,
// so the cache never has to be cleared when one starts or ends.
const fetchActiveAnnouncements = async (vendorId) => {
    try {
        return await redisService.getOrSet(
            redisKeys.publicAnnouncements(vendorId),
            () => Announcement.find({ vendorId, status: STATUS.ACTIVE })
                .select(PUBLIC_FIELDS)
                .sort({ precedence: 1 })
                .limit(PUBLIC_ANNOUNCEMENTS_MAX)
                .lean(),
            PUBLIC_CACHE_TTL_SECONDS
        );
    } catch (error) {
        throw error;
    }
};

// What the website shows right now, in precedence order. Nothing is read
// when the feature is OFF (WebsiteMaster or CompanyMaster) or the vendor
// switched announcements off in Company Settings.
const getPublicAnnouncements = async (vendorId, { websiteMaster, companyMaster, companySettings }) => {
    try {
        const isOn = featureAccessService.isFeatureOn(FEATURE_FLAGS.ANNOUNCEMENT, websiteMaster, companyMaster);
        if (!isOn || companySettings?.showAnnouncements === false) {
            return common.returnResult(true, 200, 'No announcements to show', { announcements: [] });
        }

        const now = new Date();
        const announcements = (await fetchActiveAnnouncements(vendorId))
            .filter((announcement) => isLive(announcement, now))
            .map(({ _id, title, content, precedence }) => ({ _id, title, content, precedence }));

        return common.returnResult(true, 200, 'Announcements fetched successfully', { announcements });
    } catch (error) {
        throw error;
    }
};

module.exports = {
    getSummary,
    listAnnouncements,
    getAnnouncement,
    lookupAnnouncements,
    previewPrecedence,
    createAnnouncement,
    updateAnnouncement,
    makeDefault,
    changeAnnouncementStatus,
    changeAnnouncementPrecedence,
    deleteAnnouncement,
    getPublicAnnouncements
};
