const CompanySettings = require('../models/CompanySettings');
const redisService = require('./redisService');
const mediaService = require('./mediaService');
const redisKeys = require('../utils/redisKeys');
const logger = require('../utils/logger');
const common = require('../utils/common');
const audit = require('../utils/audit');
const { STATUS } = require('../constants/statusConstants');
const { MEDIA_TYPES, IMAGE_MODULES } = require('../constants/mediaConstants');

const CACHE_TTL_SECONDS = 3600;
// companyLogo is a MediaAsset (image) id; reads replace it with the image's public
// fields (null when the image is gone). Cached together with the settings.
const LOGO_POPULATE = {
    path: 'companyLogo',
    select: '_id url width height',
    match: { status: STATUS.ACTIVE }
};
const OPTIONS = { label: 'Company settings', key: 'companySettings', populate: LOGO_POPULATE };
const LOGO_MODULE = IMAGE_MODULES.companyLogo.key;

// Fields the public landing page may see. Audit fields (who changed what)
// and the display switches stay admin-only.
const PUBLIC_FIELDS = [
    'companyName', 'companyLogo', 'phone', 'email', 'whatsapp',
    'address', 'openingHours', 'copyrightText', 'socialLinks'
];

// The vendor's non-deleted document from the DB (no cache).
const findCompanySettings = async (vendorId) => {
    try {
        return await CompanySettings.findOne({ vendorId, ...audit.notDeleted() }).populate(LOGO_POPULATE).lean();
    } catch (error) {
        throw error;
    }
};

// What to cache and how - shared by fetchCompanySettingsByVendorId and the
// single MGET in featureAccessService.loadVendorData.
const cacheEntry = (vendorId) => {
    try {
        return { key: redisKeys.companySettings(vendorId), fetch: () => findCompanySettings(vendorId), ttl: CACHE_TTL_SECONDS };
    } catch (error) {
        throw error;
    }
};

// Cached read. Returns active AND inactive settings - callers decide.
const fetchCompanySettingsByVendorId = async (vendorId) => {
    try {
        return await redisService.getOrSet(
            redisKeys.companySettings(vendorId),
            () => findCompanySettings(vendorId),
            CACHE_TTL_SECONDS
        );
    } catch (error) {
        throw error;
    }
};

const clearCache = async (vendorId) => {
    try {
        await redisService.del(redisKeys.companySettings(vendorId));
    } catch (error) {
        throw error;
    }
};

const pickPublicFields = (settings) => {
    try {
        const result = {};
        for (const field of PUBLIC_FIELDS) result[field] = settings[field];
        return result;
    } catch (error) {
        throw error;
    }
};

// The vendor's company settings are cleared from the cache by these hooks
// when their logo image changes (called by mediaService).
const onLogoImageReplaced = async (vendorId) => {
    try {
        await clearCache(vendorId);
    } catch (error) {
        throw error;
    }
};

// The logo image was deleted: the settings stop pointing to it.
const onLogoImageDeleted = async (vendorId, imageId, actorId) => {
    try {
        const outcome = await CompanySettings.updateOne(
            { vendorId, companyLogo: imageId, ...audit.notDeleted() },
            { $set: { companyLogo: null, ...audit.updateAudit(actorId) } }
        );
        if (outcome.modifiedCount > 0) await clearCache(vendorId);
    } catch (error) {
        throw error;
    }
};

// A logo must be one of the vendor's active companyLogo images. null/undefined = OK.
const checkLogo = async (vendorId, imageId) => {
    try {
        if (imageId === undefined || imageId === null) return common.returnResult(true, 200, 'No logo to check');
        const isValid = await mediaService.isActiveModuleMedia(vendorId, MEDIA_TYPES.IMAGE, LOGO_MODULE, imageId);
        return isValid
            ? common.returnResult(true, 200, 'Logo is valid')
            : common.returnResult(false, 400, 'The company logo image was not found. Upload it first.');
    } catch (error) {
        throw error;
    }
};

// The previous logo is no longer used: remove its file and record. The
// settings are already saved, so a failure here is only logged.
const deleteReplacedLogo = async (vendorId, imageId, actorId) => {
    try {
        try {
            const result = await mediaService.deleteMedia({ vendorId, mediaType: MEDIA_TYPES.IMAGE, moduleKey: LOGO_MODULE, mediaId: imageId, actorId });
            if (!result.isSuccess && result.statusCode !== 404) {
                logger.logWarning('Previous company logo could not be deleted', { vendorId, imageId, message: result.message });
            }
        } catch (deleteError) {
            logger.logWarning('Previous company logo could not be deleted', { vendorId, imageId, error: deleteError });
        }
    } catch (error) {
        throw error;
    }
};

// Landing page read: only ACTIVE settings, only public fields.
const getPublicCompanySettings = async (vendorId) => {
    try {
        const settings = await fetchCompanySettingsByVendorId(vendorId);
        if (!settings || settings.status !== STATUS.ACTIVE) {
            return common.returnResult(false, 404, 'Company settings not found');
        }
        return common.returnResult(true, 200, 'Company settings fetched successfully', {
            companySettings: pickPublicFields(settings)
        });
    } catch (error) {
        throw error;
    }
};

// The public fields of ACTIVE settings, or null - for a caller that already
// has the settings (e.g. req.companySettingsData), so nothing is read again.
const toPublicCompanySettings = (settings) => {
    try {
        if (!settings || settings.status !== STATUS.ACTIVE) return null;
        return pickPublicFields(settings);
    } catch (error) {
        throw error;
    }
};

// Admin panel: what the Company Settings form needs besides the settings
// themselves (the logo upload limits). Nothing is read from the database.
const getSummary = (vendorConfig) => {
    try {
        const { websiteMaster, companyMaster } = vendorConfig;
        const { maxSizeMB, allowedFormats } = mediaService.resolveMediaLimits(MEDIA_TYPES.IMAGE, LOGO_MODULE, websiteMaster, companyMaster);
        return common.returnResult(true, 200, 'Company settings summary fetched successfully', {
            summary: { logo: { maxSizeMB, allowedFormats } }
        });
    } catch (error) {
        throw error;
    }
};

// Admin read: the full document, active or inactive.
const getCompanySettings = async (vendorId) => {
    try {
        const settings = await fetchCompanySettingsByVendorId(vendorId);
        if (!settings) {
            return common.returnResult(false, 404, 'Company settings not found');
        }
        return common.returnResult(true, 200, 'Company settings fetched successfully', { companySettings: settings });
    } catch (error) {
        throw error;
    }
};

// The vendor's CompanyMaster being active is already guaranteed by the
// ensureVendorDataCached middleware on every company-settings route.
const createCompanySettings = async (vendorId, data, actorId) => {
    try {
        const [existing, logoCheck] = await Promise.all([
            CompanySettings.exists({ vendorId, ...audit.notDeleted() }),
            checkLogo(vendorId, data.companyLogo)
        ]);
        if (existing) {
            return common.returnResult(false, 409, 'Company settings already exist. Update them instead.');
        }
        if (!logoCheck.isSuccess) return logoCheck;

        const created = await CompanySettings.create({
            ...data,
            vendorId,
            ...audit.createAudit(actorId)
        });
        await Promise.all([clearCache(vendorId), created.populate(LOGO_POPULATE)]);

        logger.logInfo(1, 0, 'Company settings created', { vendorId });
        return common.returnResult(true, 201, 'Company settings created successfully', { companySettings: created.toObject() });
    } catch (error) {
        throw error;
    }
};

// The vendor has one document, so the generic helpers in utils/common.js
// find it by { vendorId } instead of an id. Every change clears the cache.
const clearCacheOnSuccess = async (result, vendorId) => {
    try {
        if (result.isSuccess) await clearCache(vendorId);
        return result;
    } catch (error) {
        throw error;
    }
};

const updateCompanySettings = async (vendorId, data, actorId) => {
    try {
        const isLogoSent = data.companyLogo !== undefined;
        const [previous, logoCheck] = await Promise.all([
            isLogoSent ? CompanySettings.findOne({ vendorId, ...audit.notDeleted() }).select('companyLogo').lean() : null,
            checkLogo(vendorId, data.companyLogo)
        ]);
        if (!logoCheck.isSuccess) return logoCheck;

        const result = await clearCacheOnSuccess(await common.updateById(CompanySettings, {}, data, actorId, vendorId, OPTIONS), vendorId);
        if (!result.isSuccess) return result;

        const previousLogo = previous?.companyLogo || null;
        if (previousLogo && String(previousLogo) !== String(data.companyLogo || '')) {
            await deleteReplacedLogo(vendorId, previousLogo, actorId);
        }

        logger.logInfo(1, 0, 'Company settings updated', { vendorId });
        return result;
    } catch (error) {
        throw error;
    }
};

const changeCompanySettingsStatus = async (vendorId, status, actorId) => {
    try {
        const changeStatus = status === STATUS.ACTIVE ? common.setActiveStatusToTrue : common.setActiveStatusToFalse;
        const result = await clearCacheOnSuccess(await changeStatus(CompanySettings, {}, actorId, vendorId, OPTIONS), vendorId);
        if (!result.isSuccess) return result;

        logger.logInfo(1, 0, 'Company settings status changed', { vendorId, status });
        return result;
    } catch (error) {
        throw error;
    }
};

const deleteCompanySettings = async (vendorId, actorId) => {
    try {
        const result = await clearCacheOnSuccess(await common.softDelete(CompanySettings, {}, actorId, vendorId, OPTIONS), vendorId);
        if (!result.isSuccess) return result;

        logger.logInfo(1, 0, 'Company settings deleted', { vendorId });
        return common.returnResult(true, 200, 'Company settings deleted successfully');
    } catch (error) {
        throw error;
    }
};

module.exports = {
    cacheEntry,
    fetchCompanySettingsByVendorId,
    getPublicCompanySettings,
    toPublicCompanySettings,
    getSummary,
    getCompanySettings,
    createCompanySettings,
    updateCompanySettings,
    changeCompanySettingsStatus,
    deleteCompanySettings,
    onLogoImageReplaced,
    onLogoImageDeleted
};
