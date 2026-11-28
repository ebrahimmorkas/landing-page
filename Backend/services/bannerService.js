const Banner = require('../models/Banner');
const MediaAsset = require('../models/MediaAsset');
const redisService = require('./redisService');
const featureAccessService = require('./featureAccessService');
const mediaService = require('./mediaService');
const redisKeys = require('../utils/redisKeys');
const logger = require('../utils/logger');
const common = require('../utils/common');
const audit = require('../utils/audit');
const { countCharacters } = require('../utils/richText');
const { STATUS } = require('../constants/statusConstants');
const { FEATURE_FLAGS } = require('../constants/featureConstants');
const { MEDIA_TYPES } = require('../constants/mediaConstants');
const {
    BANNER_LIMITS,
    BANNER_MEDIA_TYPES,
    BANNER_MEDIA_MODULES,
    PUBLIC_BANNERS_MAX,
    UNUSED_BANNER_MEDIA_AFTER_MS,
    UNUSED_BANNER_MEDIA_BATCH
} = require('../constants/bannerConstants');

// The Banners module. Same rules as Announcements (one default, the default
// ignores its end date, precedence 1..N without gaps, plan limit counts
// active + inactive), plus:
//   - each banner shows one upload: an image (bannerImage) or a video
//     (bannerVideo). The upload belongs to that banner only; replacing it
//     or deleting the banner deletes the old file.
//   - video banners need CompanyMaster.isVideoUploadAllowedInBanner and count
//     towards numberOfVideosAllowedInBanner. While video is off they are
//     "blocked": hidden on the website, shown as inactive in the admin panel,
//     and they can only be deleted.
//   - a banner created while the vendor has no default becomes the default.
// Every successful write clears the public cache.

const PUBLIC_CACHE_TTL_SECONDS = 3600;
// Used when a CompanyMaster / WebsiteMaster was created before these fields existed.
const DEFAULT_BANNERS_ALLOWED = 5;
const DEFAULT_VIDEOS_ALLOWED = 1;
const DEFAULT_TITLE_CHARS_ALLOWED = 300;

const OPTIONS = {
    label: 'Banner',
    key: 'banner',
    listKey: 'banners',
    notFoundMessage: 'Banner not found'
};
// The upload as the admin panel and the website need it.
const MEDIA_POPULATE = { path: 'media', select: '_id url width height format size' };
const LIST_FIELDS = '_id title mediaType media startDate endDate isDefault precedence status updatedAt';
const DETAIL_FIELDS = '_id title mediaType media startDate endDate isDefault precedence status createdAt updatedAt';
const PUBLIC_FIELDS = '_id title mediaType media startDate endDate isDefault precedence';
const LOOKUP_FIELDS = '_id title mediaType startDate status precedence';

const NEED_NEW_DEFAULT = 'This is the default banner. Choose another banner to become the default before deleting it.';
const CANNOT_UNSET_DEFAULT = 'A banner must stay the default until you make another banner the default.';
const DEFAULT_CLASH = 'The default banner was changed at the same time. Please refresh and try again.';
const VIDEO_NOT_IN_PLAN = 'Video banners are not included in your plan.';
const VIDEO_BANNER_LOCKED = 'Video banners are no longer included in your plan, so this banner can only be deleted.';

// --------------------------------------------------------------------------
// Helpers
// --------------------------------------------------------------------------

const clearPublicCache = async (vendorId) => {
    try {
        await redisService.del(redisKeys.publicBanners(vendorId));
    } catch (error) {
        throw error;
    }
};

// Limits from WebsiteMaster (title length) and CompanyMaster (plan).
const getLimits = ({ websiteMaster, companyMaster } = {}) => {
    try {
        const pick = (value, fallback) => (Number.isInteger(value) && value >= 0 ? value : fallback);
        return {
            titleChars: pick(websiteMaster?.numberOfCharsAllowedInBannerTitle, DEFAULT_TITLE_CHARS_ALLOWED),
            allowed: pick(companyMaster?.numberOfBannersAllowed, DEFAULT_BANNERS_ALLOWED),
            videoAllowed: companyMaster?.isVideoUploadAllowedInBanner === true,
            videosAllowed: pick(companyMaster?.numberOfVideosAllowedInBanner, DEFAULT_VIDEOS_ALLOWED)
        };
    } catch (error) {
        throw error;
    }
};

// A video banner while the plan has no videos: hidden and delete-only.
const isVideoBlocked = (banner, limits) => {
    try {
        return banner.mediaType === BANNER_MEDIA_TYPES.VIDEO && !limits.videoAllowed;
    } catch (error) {
        throw error;
    }
};

// Banners that may be shown / chosen as the default: not blocked.
const eligibleFilter = (limits) => {
    try {
        return limits.videoAllowed ? {} : { mediaType: BANNER_MEDIA_TYPES.IMAGE };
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

const checkTitle = (title, limits) => {
    try {
        if (title === undefined) return null;
        const length = countCharacters(title);
        if (length > limits.titleChars) {
            return common.returnResult(false, 400, `Title can have at most ${limits.titleChars} characters (it has ${length}).`);
        }
        return null;
    } catch (error) {
        throw error;
    }
};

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
        return await common.countPrecedence(Banner, vendorId);
    } catch (error) {
        throw error;
    }
};

const countVideoBanners = async (vendorId, excludeId = null) => {
    try {
        const filter = { vendorId, mediaType: BANNER_MEDIA_TYPES.VIDEO, ...audit.notDeleted() };
        if (excludeId) filter._id = { $ne: excludeId };
        return await Banner.countDocuments(filter);
    } catch (error) {
        throw error;
    }
};

// May one more banner use a video? (excludeId = the banner being edited.)
const checkVideoAllowance = async (vendorId, limits, excludeId = null) => {
    try {
        if (!limits.videoAllowed) return common.returnResult(false, 403, VIDEO_NOT_IN_PLAN);
        const videos = await countVideoBanners(vendorId, excludeId);
        if (videos >= limits.videosAllowed) {
            return common.returnResult(false, 409, limits.videosAllowed === 0
                ? VIDEO_NOT_IN_PLAN
                : `You have used all ${limits.videosAllowed} video banners in your plan. Use an image, or delete a video banner first.`);
        }
        return common.returnResult(true, 200, 'Video allowed');
    } catch (error) {
        throw error;
    }
};

// The upload must be the vendor's active upload of the matching banner
// module, and not used by another banner.
const checkMedia = async (vendorId, mediaType, mediaId, excludeId = null) => {
    try {
        const usedBy = { vendorId, media: mediaId, ...audit.notDeleted() };
        if (excludeId) usedBy._id = { $ne: excludeId };
        const [isValid, isUsed] = await Promise.all([
            mediaService.isActiveModuleMedia(vendorId, mediaType, BANNER_MEDIA_MODULES[mediaType], mediaId),
            Banner.exists(usedBy)
        ]);
        if (!isValid) {
            return common.returnResult(false, 400, `The banner ${mediaType} was not found. Upload it again.`);
        }
        if (isUsed) return common.returnResult(false, 409, `This ${mediaType} is already used by another banner.`);
        return null;
    } catch (error) {
        throw error;
    }
};

// Removes an upload no banner uses any more (replaced, banner deleted, or
// a save that was refused). Never fails the request: the file is only
// logged when it can't be removed (the clean-up pass retries it later).
// mediaService refuses (409) an upload that a banner still uses.
const discardMedia = async (vendorId, mediaType, mediaId, actorId) => {
    try {
        if (!mediaId || !BANNER_MEDIA_MODULES[mediaType]) return;
        try {
            const result = await mediaService.deleteMedia({
                vendorId, mediaType, moduleKey: BANNER_MEDIA_MODULES[mediaType], mediaId, actorId
            });
            if (!result.isSuccess && result.statusCode !== 404 && result.statusCode !== 409) {
                logger.logWarning('Unused banner upload could not be deleted', { vendorId, mediaType, mediaId, message: result.message });
            }
        } catch (deleteError) {
            logger.logWarning('Unused banner upload could not be deleted', { vendorId, mediaType, mediaId, error: deleteError });
        }
    } catch (error) {
        throw error;
    }
};

// Uploads older than UNUSED_BANNER_MEDIA_AFTER_MS that no banner uses (the
// browser was closed between uploading and saving). A few per pass, after
// a banner is saved - no background job needed.
const removeUnusedMedia = async (vendorId, actorId) => {
    try {
        const cutoff = new Date(Date.now() - UNUSED_BANNER_MEDIA_AFTER_MS);
        const candidates = await MediaAsset.find({
            vendorId,
            status: STATUS.ACTIVE,
            createdAt: { $lt: cutoff },
            $or: Object.entries(BANNER_MEDIA_MODULES).map(([mediaType, module]) => ({ mediaType, module }))
        }).select('_id mediaType').limit(UNUSED_BANNER_MEDIA_BATCH).lean();
        if (!candidates.length) return;

        const used = await Banner.find({ vendorId, media: { $in: candidates.map((c) => c._id) }, ...audit.notDeleted() })
            .select('media').lean();
        const usedIds = new Set(used.map((banner) => String(banner.media)));
        await Promise.all(candidates
            .filter((candidate) => !usedIds.has(String(candidate._id)))
            .map((candidate) => discardMedia(vendorId, candidate.mediaType, candidate._id, actorId)));
    } catch (error) {
        throw error;
    }
};

// Runs removeUnusedMedia without making the request wait for it.
const scheduleUnusedMediaCleanup = (vendorId, actorId) => {
    try {
        removeUnusedMedia(vendorId, actorId).catch((cleanupError) => {
            logger.logWarning('Unused banner uploads could not be cleaned up', { vendorId, error: cleanupError });
        });
    } catch (error) {
        throw error;
    }
};

// Makes `bannerId` the vendor's only default (old default unset first).
const switchDefault = async (vendorId, bannerId, actorId) => {
    try {
        await Banner.updateMany(
            { vendorId, isDefault: true, _id: { $ne: bannerId }, ...audit.notDeleted() },
            { $set: { isDefault: false, ...audit.updateAudit(actorId) } }
        );
        const outcome = await Banner.updateOne(
            { _id: bannerId, vendorId, ...audit.notDeleted() },
            { $set: { isDefault: true, ...audit.updateAudit(actorId) } }
        );
        return outcome.matchedCount > 0
            ? common.returnResult(true, 200, 'Default banner changed')
            : common.returnResult(false, 404, OPTIONS.notFoundMessage);
    } catch (error) {
        if (common.isDuplicateKeyError(error)) return common.returnResult(false, 409, DEFAULT_CLASH);
        throw error;
    }
};

// The admin view of a banner: isVideoBlocked tells the panel to show it as
// inactive and offer only Delete.
const toAdminBanner = (banner, limits) => {
    try {
        return { ...banner, isVideoBlocked: isVideoBlocked(banner, limits) };
    } catch (error) {
        throw error;
    }
};

const fetchDetail = async (vendorId, bannerId, limits) => {
    try {
        const result = await common.getByID(Banner, bannerId, vendorId, { ...OPTIONS, select: DETAIL_FIELDS, populate: MEDIA_POPULATE });
        if (!result.isSuccess) return result;
        return common.returnResult(true, 200, result.message, { banner: toAdminBanner(result.meta.banner, limits) });
    } catch (error) {
        throw error;
    }
};

// The banner, or a refusal when it is missing or blocked (delete-only).
const findEditable = async (vendorId, bannerId, limits, select) => {
    try {
        const banner = await Banner.findOne({ _id: bannerId, vendorId, ...audit.notDeleted() }).select(`mediaType ${select}`).lean();
        if (!banner) return { error: common.returnResult(false, 404, OPTIONS.notFoundMessage) };
        if (isVideoBlocked(banner, limits)) return { error: common.returnResult(false, 403, VIDEO_BANNER_LOCKED) };
        return { banner };
    } catch (error) {
        throw error;
    }
};

// Shown right now? Active, started, and not ended - the default ignores its
// end date but waits for its start date.
const isLive = (banner, now) => {
    try {
        const start = toDate(banner.startDate);
        const end = toDate(banner.endDate);
        if (start && start > now) return false;
        if (!banner.isDefault && end && end <= now) return false;
        return true;
    } catch (error) {
        throw error;
    }
};

// --------------------------------------------------------------------------
// Media hooks (called by mediaService)
// --------------------------------------------------------------------------

// Before a banner video is uploaded: video in the plan, and a video banner left.
const checkVideoUpload = async (vendorId, companyMaster) => {
    try {
        return await checkVideoAllowance(vendorId, getLimits({ companyMaster }));
    } catch (error) {
        throw error;
    }
};

const isMediaInUse = async (vendorId, mediaId) => {
    try {
        if (!common.isValidObjectId(mediaId)) return false;
        return !!(await Banner.exists({ vendorId, media: mediaId, ...audit.notDeleted() }));
    } catch (error) {
        throw error;
    }
};

// A banner's file was replaced (same upload id, new url).
const onBannerMediaReplaced = async (vendorId) => {
    try {
        await clearPublicCache(vendorId);
    } catch (error) {
        throw error;
    }
};

// --------------------------------------------------------------------------
// Admin panel
// --------------------------------------------------------------------------

// Header of the module page: plan usage, limits for the form (title length,
// upload sizes and formats, videos), and the current default.
const getSummary = async (vendorId, vendorConfig) => {
    try {
        const limits = getLimits(vendorConfig);
        const [used, active, videoCount, defaultBanner] = await Promise.all([
            countUsed(vendorId),
            Banner.countDocuments({ vendorId, status: STATUS.ACTIVE, ...eligibleFilter(limits) }),
            countVideoBanners(vendorId),
            Banner.findOne({ vendorId, isDefault: true, ...audit.notDeleted() }).select(LOOKUP_FIELDS).lean()
        ]);
        const uploadLimits = (mediaType) => {
            const { maxSizeMB, allowedFormats } = mediaService.resolveMediaLimits(
                mediaType, BANNER_MEDIA_MODULES[mediaType], vendorConfig.websiteMaster, vendorConfig.companyMaster
            );
            return { maxSizeMB, allowedFormats };
        };

        return common.returnResult(true, 200, 'Banner summary fetched successfully', {
            summary: {
                usedCount: used,
                activeCount: active,
                allowedCount: limits.allowed,
                titleCharsAllowed: limits.titleChars,
                isVideoAllowed: limits.videoAllowed,
                videoCount,
                videosAllowed: limits.videoAllowed ? limits.videosAllowed : 0,
                image: uploadLimits(MEDIA_TYPES.IMAGE),
                video: limits.videoAllowed ? uploadLimits(MEDIA_TYPES.VIDEO) : null,
                defaultBanner: defaultBanner ? toAdminBanner(defaultBanner, limits) : null,
                showBanners: vendorConfig.companySettings?.showBanners !== false
            }
        });
    } catch (error) {
        throw error;
    }
};

// One page, in precedence order. Optional status and title search. While
// video is off, blocked video banners count as inactive (I), not active.
const listBanners = async (vendorId, { page, limit, status, search } = {}, vendorConfig) => {
    try {
        const limits = getLimits(vendorConfig);
        const filter = {};
        if (status === STATUS.ACTIVE) Object.assign(filter, { status: STATUS.ACTIVE }, eligibleFilter(limits));
        if (status === STATUS.INACTIVE) {
            if (limits.videoAllowed) filter.status = STATUS.INACTIVE;
            else filter.$or = [{ status: STATUS.INACTIVE }, { mediaType: BANNER_MEDIA_TYPES.VIDEO }];
        }
        if (search) filter.title = { $regex: common.escapeRegex(search), $options: 'i' };

        const result = await common.getAll(Banner, filter, vendorId, {
            ...OPTIONS,
            page,
            limit,
            select: LIST_FIELDS,
            populate: MEDIA_POPULATE,
            sort: { precedence: 1 }
        });
        if (!result.isSuccess) return result;
        return common.returnResult(true, 200, result.message, {
            banners: result.meta.banners.map((banner) => toAdminBanner(banner, limits)),
            pagination: result.meta.pagination
        });
    } catch (error) {
        throw error;
    }
};

const getBanner = async (vendorId, bannerId, vendorConfig) => {
    try {
        return await fetchDetail(vendorId, bannerId, getLimits(vendorConfig));
    } catch (error) {
        throw error;
    }
};

// "Choose the new default" search. Blocked video banners can't be chosen.
const lookupBanners = async (vendorId, { search, excludeId, limit } = {}, vendorConfig) => {
    try {
        const filter = { vendorId, ...audit.notDeleted(), ...eligibleFilter(getLimits(vendorConfig)) };
        if (excludeId) filter._id = { $ne: excludeId };
        if (search) filter.title = { $regex: common.escapeRegex(search), $options: 'i' };

        const banners = await Banner.find(filter)
            .select(LOOKUP_FIELDS)
            .sort({ precedence: 1 })
            .limit(Math.min(limit || BANNER_LIMITS.LOOKUP_MAX_RESULTS, BANNER_LIMITS.LOOKUP_MAX_RESULTS))
            .lean();
        return common.returnResult(true, 200, 'Banners fetched successfully', { banners });
    } catch (error) {
        throw error;
    }
};

// What saving this precedence would shift - for the confirmation dialog.
const previewPrecedence = async (vendorId, { precedence, bannerId }) => {
    try {
        const result = await common.previewPrecedence(Banner, vendorId, bannerId || null, precedence, OPTIONS);
        if (!result.isSuccess) return result;
        return common.returnResult(true, 200, result.message, { preview: result.meta });
    } catch (error) {
        throw error;
    }
};

const createBannerRecord = async (vendorId, data, actorId, limits) => {
    try {
        const used = await countUsed(vendorId);
        if (used >= limits.allowed) {
            return common.returnResult(false, 409, limits.allowed === 0
                ? 'Your plan does not include any banners.'
                : `You have used all ${limits.allowed} banners in your plan. Delete one to create another.`);
        }

        const titleError = checkTitle(data.title, limits);
        if (titleError) return titleError;

        if (data.mediaType === BANNER_MEDIA_TYPES.VIDEO) {
            const allowance = await checkVideoAllowance(vendorId, limits);
            if (!allowance.isSuccess) return allowance;
        }
        const [mediaError, hasDefault] = await Promise.all([
            checkMedia(vendorId, data.mediaType, data.media),
            Banner.exists({ vendorId, isDefault: true, ...audit.notDeleted() })
        ]);
        if (mediaError) return mediaError;

        // No default yet (first banner, or the last default was deleted) -> this one.
        const becomesDefault = !hasDefault;
        const precedence = await common.makeRoomAtPrecedence(Banner, vendorId, data.precedence, actorId);

        let created;
        try {
            created = await Banner.create({
                vendorId,
                title: data.title,
                mediaType: data.mediaType,
                media: data.media,
                startDate: data.startDate || null,
                endDate: data.endDate || null,
                isDefault: becomesDefault,
                precedence,
                ...audit.createAudit(actorId)
            });
        } catch (createError) {
            // Two banners became "the default" at the same moment. Undo the
            // room made at `precedence` (nothing was saved there).
            if (common.isDuplicateKeyError(createError)) {
                await common.closePrecedenceGap(Banner, vendorId, precedence, actorId);
                return common.returnResult(false, 409, DEFAULT_CLASH);
            }
            throw createError;
        }

        if (data.isDefault === true && !becomesDefault) {
            const switched = await switchDefault(vendorId, created._id, actorId);
            if (!switched.isSuccess) {
                logger.logWarning('Banner created but could not be made the default', { vendorId, bannerId: created._id });
            }
        }
        return common.returnResult(true, 201, 'Banner created successfully', { bannerId: created._id });
    } catch (error) {
        throw error;
    }
};

// The admin panel uploads the file first (/api/media/<type>/banner<Type>),
// then creates the banner with its id. If the banner is refused, that
// upload is deleted so nothing is left unused.
const createBanner = async (vendorId, data, actorId, vendorConfig) => {
    try {
        const limits = getLimits(vendorConfig);
        let result;
        try {
            result = await createBannerRecord(vendorId, data, actorId, limits);
        } catch (createError) {
            await discardMedia(vendorId, data.mediaType, data.media, actorId);
            throw createError;
        }
        if (!result.isSuccess) {
            await discardMedia(vendorId, data.mediaType, data.media, actorId);
            return result;
        }

        await clearPublicCache(vendorId);
        scheduleUnusedMediaCleanup(vendorId, actorId);
        logger.logInfo('Banner created', { vendorId, bannerId: result.meta.bannerId, mediaType: data.mediaType });
        const detail = await fetchDetail(vendorId, result.meta.bannerId, limits);
        return common.returnResult(true, 201, result.message, detail.meta);
    } catch (error) {
        throw error;
    }
};

// -> { result, replacedMedia } - replacedMedia = the upload to delete afterwards.
const updateBannerRecord = async (vendorId, bannerId, data, actorId, limits) => {
    try {
        const { banner: current, error } = await findEditable(vendorId, bannerId, limits, 'media startDate endDate isDefault precedence');
        if (error) return { result: error };

        if (data.isDefault === false && current.isDefault) {
            return { result: common.returnResult(false, 400, CANNOT_UNSET_DEFAULT) };
        }
        const titleError = checkTitle(data.title, limits);
        if (titleError) return { result: titleError };

        const mediaChanged = data.media !== undefined && String(data.media) !== String(current.media);
        if (data.media !== undefined && !mediaChanged && data.mediaType !== current.mediaType) {
            return { result: common.returnResult(false, 400, 'The media type does not match the banner\'s upload.') };
        }
        if (mediaChanged) {
            if (data.mediaType === BANNER_MEDIA_TYPES.VIDEO) {
                const allowance = await checkVideoAllowance(vendorId, limits, bannerId);
                if (!allowance.isSuccess) return { result: allowance };
            }
            const mediaError = await checkMedia(vendorId, data.mediaType, data.media, bannerId);
            if (mediaError) return { result: mediaError };
        }

        const startDate = data.startDate !== undefined ? data.startDate : current.startDate;
        const endDate = data.endDate !== undefined ? data.endDate : current.endDate;
        const dateError = checkDates(startDate, endDate);
        if (dateError) return { result: dateError };

        const set = {};
        if (data.title !== undefined) set.title = data.title;
        if (data.startDate !== undefined) set.startDate = data.startDate || null;
        if (data.endDate !== undefined) set.endDate = data.endDate || null;
        if (mediaChanged) Object.assign(set, { mediaType: data.mediaType, media: data.media });

        if (Object.keys(set).length) {
            const updated = await common.updateById(Banner, bannerId, set, actorId, vendorId, { ...OPTIONS, select: '_id' });
            if (!updated.isSuccess) return { result: updated };
        }
        if (data.precedence !== undefined && data.precedence !== current.precedence) {
            const moved = await common.moveToPrecedence(Banner, vendorId, bannerId, data.precedence, actorId, OPTIONS);
            if (!moved.isSuccess) return { result: moved };
        }
        if (data.isDefault === true && !current.isDefault) {
            const switched = await switchDefault(vendorId, bannerId, actorId);
            if (!switched.isSuccess) return { result: switched };
        }
        return {
            result: common.returnResult(true, 200, 'Banner updated successfully'),
            replacedMedia: mediaChanged ? { mediaType: current.mediaType, media: current.media } : null
        };
    } catch (error) {
        throw error;
    }
};

// A new file of the SAME type is swapped in place (PUT /api/media/..., same
// id) and needs no change here. A new upload (other type, or a new id) is
// sent as { mediaType, media }; the old upload is then deleted.
const updateBanner = async (vendorId, bannerId, data, actorId, vendorConfig) => {
    try {
        const limits = getLimits(vendorConfig);
        let outcome;
        try {
            outcome = await updateBannerRecord(vendorId, bannerId, data, actorId, limits);
        } catch (updateError) {
            // Never removes an upload a banner uses (mediaService refuses it).
            await discardMedia(vendorId, data.mediaType, data.media, actorId);
            throw updateError;
        }
        if (!outcome.result.isSuccess) {
            await discardMedia(vendorId, data.mediaType, data.media, actorId);
            return outcome.result;
        }

        if (outcome.replacedMedia) {
            await discardMedia(vendorId, outcome.replacedMedia.mediaType, outcome.replacedMedia.media, actorId);
            scheduleUnusedMediaCleanup(vendorId, actorId);
        }
        await clearPublicCache(vendorId);

        logger.logInfo('Banner updated', { vendorId, bannerId });
        const detail = await fetchDetail(vendorId, bannerId, limits);
        return common.returnResult(true, 200, outcome.result.message, detail.meta);
    } catch (error) {
        throw error;
    }
};

const makeDefault = async (vendorId, bannerId, actorId, vendorConfig) => {
    try {
        const { error } = await findEditable(vendorId, bannerId, getLimits(vendorConfig), '_id');
        if (error) return error;

        const result = await switchDefault(vendorId, bannerId, actorId);
        if (!result.isSuccess) return result;
        await clearPublicCache(vendorId);

        logger.logInfo('Default banner changed', { vendorId, bannerId });
        return common.returnResult(true, 200, 'Default banner changed successfully');
    } catch (error) {
        throw error;
    }
};

// Active = shown on the website, inactive = hidden but kept. A blocked
// video banner can't be changed (it is inactive until video is back in the plan).
const changeBannerStatus = async (vendorId, bannerId, status, actorId, vendorConfig) => {
    try {
        const limits = getLimits(vendorConfig);
        const { error } = await findEditable(vendorId, bannerId, limits, '_id');
        if (error) return error;

        const changeStatus = status === STATUS.ACTIVE ? common.setActiveStatusToTrue : common.setActiveStatusToFalse;
        const result = await changeStatus(Banner, bannerId, actorId, vendorId, { ...OPTIONS, select: LIST_FIELDS, populate: MEDIA_POPULATE });
        if (!result.isSuccess) return result;
        await clearPublicCache(vendorId);

        logger.logInfo('Banner status changed', { vendorId, bannerId, status });
        return common.returnResult(true, 200, result.message, { banner: toAdminBanner(result.meta.banner, limits) });
    } catch (error) {
        throw error;
    }
};

// Drag & drop / move up / move down. The others shift to make room.
const changeBannerPrecedence = async (vendorId, bannerId, precedence, actorId, vendorConfig) => {
    try {
        const { error } = await findEditable(vendorId, bannerId, getLimits(vendorConfig), '_id');
        if (error) return error;

        const result = await common.moveToPrecedence(Banner, vendorId, bannerId, precedence, actorId, OPTIONS);
        if (!result.isSuccess) return result;
        await clearPublicCache(vendorId);

        logger.logInfo('Banner order changed', { vendorId, bannerId, precedence: result.meta.precedence });
        return common.returnResult(true, 200, 'Order updated successfully', { precedence: result.meta.precedence });
    } catch (error) {
        throw error;
    }
};

// Soft delete, then its upload is deleted. Deleting the default needs
// newDefaultId when another banner can take its place (blocked video
// banners can't); otherwise the vendor has no default until a banner is
// created or made the default. The banners after it move up one place.
const deleteBanner = async (vendorId, bannerId, newDefaultId, actorId, vendorConfig) => {
    try {
        const limits = getLimits(vendorConfig);
        const current = await Banner.findOne({ _id: bannerId, vendorId, ...audit.notDeleted() })
            .select('isDefault precedence mediaType media')
            .lean();
        if (!current) return common.returnResult(false, 404, OPTIONS.notFoundMessage);

        if (current.isDefault) {
            const candidates = await Banner.countDocuments({
                vendorId, _id: { $ne: bannerId }, ...audit.notDeleted(), ...eligibleFilter(limits)
            });
            if (candidates > 0) {
                if (!newDefaultId) return common.returnResult(false, 409, NEED_NEW_DEFAULT);
                if (String(newDefaultId) === String(bannerId)) {
                    return common.returnResult(false, 400, 'Choose a different banner to become the default.');
                }
                const exists = await Banner.exists({ _id: newDefaultId, vendorId, ...audit.notDeleted(), ...eligibleFilter(limits) });
                if (!exists) return common.returnResult(false, 400, 'The banner chosen as the new default was not found.');
            }
        }

        const result = await common.softDelete(Banner, bannerId, actorId, vendorId, {
            ...OPTIONS,
            select: '_id',
            // A deleted banner is never the default.
            set: { isDefault: false }
        });
        if (!result.isSuccess) return result;

        const [switched] = await Promise.all([
            current.isDefault && newDefaultId ? switchDefault(vendorId, newDefaultId, actorId) : null,
            common.closePrecedenceGap(Banner, vendorId, current.precedence, actorId),
            discardMedia(vendorId, current.mediaType, current.media, actorId)
        ]);
        if (switched && !switched.isSuccess) {
            logger.logWarning('Default banner deleted but the new default could not be set', { vendorId, bannerId, newDefaultId });
        }
        await clearPublicCache(vendorId);

        logger.logInfo('Banner deleted', { vendorId, bannerId, newDefaultId: newDefaultId || null });
        return common.returnResult(true, 200, 'Banner deleted successfully');
    } catch (error) {
        throw error;
    }
};

// --------------------------------------------------------------------------
// Public website
// --------------------------------------------------------------------------

// The vendor's active banners with their upload (cached). Dates and the
// video switch are checked per request, so the cache is cleared only on writes.
const fetchActiveBanners = async (vendorId) => {
    try {
        return await redisService.getOrSet(
            redisKeys.publicBanners(vendorId),
            () => Banner.find({ vendorId, status: STATUS.ACTIVE })
                .select(PUBLIC_FIELDS)
                .populate(MEDIA_POPULATE)
                .sort({ precedence: 1 })
                .limit(PUBLIC_BANNERS_MAX)
                .lean(),
            PUBLIC_CACHE_TTL_SECONDS
        );
    } catch (error) {
        throw error;
    }
};

const toPublicMedia = (banner) => {
    try {
        const { url, width, height, format } = banner.media;
        return banner.mediaType === BANNER_MEDIA_TYPES.VIDEO ? { url, format } : { url, width, height };
    } catch (error) {
        throw error;
    }
};

// What the website shows right now, in precedence order. Nothing is read
// when the feature is OFF or the vendor switched banners off in Company
// Settings. Video banners are left out while the plan has no videos.
const getPublicBanners = async (vendorId, vendorConfig) => {
    try {
        const { websiteMaster, companyMaster, companySettings } = vendorConfig;
        const isOn = featureAccessService.isFeatureOn(FEATURE_FLAGS.BANNER, websiteMaster, companyMaster);
        if (!isOn || companySettings?.showBanners === false) {
            return common.returnResult(true, 200, 'No banners to show', { banners: [] });
        }

        const limits = getLimits(vendorConfig);
        const now = new Date();
        const banners = (await fetchActiveBanners(vendorId))
            .filter((banner) => banner.media && !isVideoBlocked(banner, limits) && isLive(banner, now))
            .map((banner) => ({
                _id: banner._id,
                title: banner.title,
                mediaType: banner.mediaType,
                media: toPublicMedia(banner),
                precedence: banner.precedence
            }));

        return common.returnResult(true, 200, 'Banners fetched successfully', { banners });
    } catch (error) {
        throw error;
    }
};

module.exports = {
    // Media hooks
    checkVideoUpload,
    isMediaInUse,
    onBannerMediaReplaced,
    // Admin panel
    getSummary,
    listBanners,
    getBanner,
    lookupBanners,
    previewPrecedence,
    createBanner,
    updateBanner,
    makeDefault,
    changeBannerStatus,
    changeBannerPrecedence,
    deleteBanner,
    // Website
    getPublicBanners
};
