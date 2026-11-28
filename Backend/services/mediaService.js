const crypto = require('crypto');
const MediaAsset = require('../models/MediaAsset');
const storageCredentialsService = require('./storageCredentialsService');
const imageProcessingService = require('./imageProcessingService');
const mediaContentService = require('./mediaContentService');
const { getProvider } = require('./storageProviders/providerFactory');
const logger = require('../utils/logger');
const common = require('../utils/common');
const audit = require('../utils/audit');
const { STATUS } = require('../constants/statusConstants');
const {
    MEDIA_TYPES,
    MEDIA_TYPE_CONFIG,
    IMAGE_MODULES,
    VIDEO_MODULES,
    FORMAT_CONTENT_TYPES,
    ORIGINAL_NAME_MAX_LENGTH
} = require('../constants/mediaConstants');

// Uploads, replaces, deletes and lists images, videos and files. The three
// types work the same way; the differences:
//   image - held in RAM, optimised (WebP, max 2560px, no metadata) before it is stored
//   video - streamed to a temporary file, stored as uploaded (no converting)
//   file  - streamed to a temporary file, stored as uploaded; a download is
//           saved under the original name where the provider allows it (S3/R2)

const BYTES_PER_MB = 1024 * 1024;

// What the public (landing page) sees per type, and what the admin panel
// sees in addition. A file's original name is public: it is what a download
// is saved as anyway.
const PUBLIC_FIELDS = Object.freeze({
    [MEDIA_TYPES.IMAGE]: '_id mediaType module url width height',
    [MEDIA_TYPES.VIDEO]: '_id mediaType module url format size',
    [MEDIA_TYPES.FILE]: '_id mediaType module url format size originalName'
});
const ADMIN_EXTRA_FIELDS = 'originalName originalSize createdAt';

const getFields = (mediaType, isAdmin) => {
    try {
        const publicFields = PUBLIC_FIELDS[mediaType];
        if (!isAdmin) return publicFields;
        return [...new Set(`${publicFields} ${ADMIN_EXTRA_FIELDS}`.split(' '))].join(' ');
    } catch (error) {
        throw error;
    }
};

// =============================================================================
// Limits
// =============================================================================

const isPositiveNumber = (value) => {
    try {
        return typeof value === 'number' && Number.isFinite(value) && value > 0;
    } catch (error) {
        throw error;
    }
};

// The limits for one module of one type (e.g. the company logo):
//   size    = the module's CompanyMaster field (its sizeField, e.g.
//             sizeOfImageUploadAllowedInCompanyLogo), capped by
//             WebsiteMaster.maxImageSizeMB. Empty = the platform maximum.
//   formats = WebsiteMaster.imageFormatAllowed (same for every vendor and
//             module). Empty = every supported format.
const resolveMediaLimits = (mediaType, moduleKey, websiteMaster, companyMaster) => {
    try {
        const { fields, formats, defaultMaxSizeMB, modules } = MEDIA_TYPE_CONFIG[mediaType];
        const platformMaxMB = isPositiveNumber(websiteMaster?.[fields.maxSizeMB])
            ? websiteMaster[fields.maxSizeMB]
            : defaultMaxSizeMB;

        const sizeField = modules[moduleKey]?.sizeField;
        const moduleMaxMB = sizeField && isPositiveNumber(companyMaster?.[sizeField]) ? companyMaster[sizeField] : null;
        const maxSizeMB = moduleMaxMB === null ? platformMaxMB : Math.min(moduleMaxMB, platformMaxMB);

        const platformFormats = websiteMaster?.[fields.formatAllowed] || [];
        const allowedFormats = platformFormats.length ? platformFormats : formats;

        return {
            maxSizeMB,
            maxSizeBytes: Math.floor(maxSizeMB * BYTES_PER_MB),
            allowedFormats
        };
    } catch (error) {
        throw error;
    }
};

// =============================================================================
// Storage helpers
// =============================================================================

// <encoded vendor id>/<type folder>/<module folder>. The vendor id is encoded
// (common.encodeId) so it never appears in a public URL.
const buildStorageMeta = ({ vendorId, mediaType, moduleKey, mimeType, format, contentDisposition }) => {
    try {
        const config = MEDIA_TYPE_CONFIG[mediaType];
        return {
            folder: `${common.encodeId(vendorId)}/${config.folder}/${config.modules[moduleKey].folder}`,
            // Random, so names never clash and reveal nothing.
            fileName: `${crypto.randomBytes(16).toString('base64url')}.${format}`,
            mimeType,
            mediaType,
            contentDisposition: contentDisposition || null
        };
    } catch (error) {
        throw error;
    }
};

// "inline" opens what the browser can show (pdf, txt) and downloads the
// rest; either way it is saved under the original name. filename= is an
// ASCII fallback for old browsers, filename*= the real (UTF-8) name.
const buildContentDisposition = (originalName) => {
    try {
        if (!originalName) return null;
        const asciiName = originalName.replace(/[^\x20-\x7e]|["\\%;]/g, '_');
        return `inline; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(originalName)}`;
    } catch (error) {
        throw error;
    }
};

// The original name, made safe to store and show: no path, no control
// characters, at most ORIGINAL_NAME_MAX_LENGTH characters.
const cleanOriginalName = (name) => {
    try {
        const baseName = String(name || '').split(/[\\/]/).pop().replace(/[\u0000-\u001f\u007f]/g, '').trim();
        return baseName.slice(-ORIGINAL_NAME_MAX_LENGTH) || null;
    } catch (error) {
        throw error;
    }
};

// Deletes a stored file. Never throws: a failure is logged and reported as
// false, because the caller decides whether that blocks the request.
const deleteStoredFile = async (vendorId, asset) => {
    try {
        const credentials = await storageCredentialsService.resolveAssetCredentials(vendorId, asset);
        if (!credentials) {
            logger.logWarning('No known account holds this file any more - file left in storage', {
                vendorId, mediaId: asset._id, mediaType: asset.mediaType, provider: asset.provider, storageAccount: asset.storageAccount
            });
            return true;
        }
        await getProvider(asset.provider).delete(asset.key, credentials, { mediaType: asset.mediaType });
        return true;
    } catch (error) {
        logger.logWarning('Could not delete a file from storage', {
            vendorId, mediaId: asset._id, mediaType: asset.mediaType, provider: asset.provider, error
        });
        return false;
    }
};

// Images: optimised in RAM. -> { busy } | { failed } | { source, fields }
const prepareImage = async (vendorId, moduleKey, file) => {
    try {
        let optimized;
        try {
            optimized = await imageProcessingService.optimizeImage(file.buffer);
        } catch (processingError) {
            logger.logWarning('Image could not be processed', { vendorId, moduleKey, error: processingError });
            return { failed: true };
        }
        if (optimized.busy) return { busy: true };

        return {
            source: { buffer: optimized.buffer },
            fields: {
                mimeType: optimized.mimeType,
                format: optimized.format,
                size: optimized.size,
                width: optimized.width,
                height: optimized.height,
                originalSize: file.size
            }
        };
    } catch (error) {
        throw error;
    }
};

// Videos and files: stored as uploaded, streamed from the temporary file.
const prepareAsIs = (mediaType, file, format, originalName) => {
    try {
        return {
            source: { path: file.path, size: file.size },
            contentDisposition: mediaType === MEDIA_TYPES.FILE ? buildContentDisposition(originalName) : null,
            fields: {
                mimeType: FORMAT_CONTENT_TYPES[format],
                format,
                size: file.size,
                width: null,
                height: null,
                originalSize: file.size
            }
        };
    } catch (error) {
        throw error;
    }
};

// Checks (and for images optimises) the file, then stores it. Shared by
// upload and replace. -> returnResult; on success meta = { fields } for the MediaAsset.
const processAndStore = async ({ vendorId, mediaType, moduleKey, file, websiteMaster, companyMaster }) => {
    try {
        const typeLabel = MEDIA_TYPE_CONFIG[mediaType].label.toLowerCase();
        if (!file || !file.size || (!file.buffer && !file.path)) {
            return common.returnResult(false, 400, `Please choose a ${typeLabel} to upload.`);
        }

        const limits = resolveMediaLimits(mediaType, moduleKey, websiteMaster, companyMaster);
        if (file.size > limits.maxSizeBytes) {
            return common.returnResult(false, 400, `The ${typeLabel} must be ${limits.maxSizeMB} MB or smaller.`);
        }

        const contentCheck = await mediaContentService.checkFileContent(mediaType, file, limits.allowedFormats);
        if (!contentCheck.valid) {
            return common.returnResult(false, 400, contentCheck.message);
        }

        // Resolve the account before spending CPU on the file.
        const target = await storageCredentialsService.resolveUploadTarget({ vendorId, mediaType, websiteMaster, companyMaster });
        if (!target.isSuccess) return target;
        const { provider, credentials, storageAccount } = target.meta;

        const originalName = cleanOriginalName(file.originalname);
        let prepared;
        if (mediaType === MEDIA_TYPES.IMAGE) {
            prepared = await prepareImage(vendorId, moduleKey, file);
            if (prepared.failed) {
                return common.returnResult(false, 400, 'The image could not be read. It may be damaged or too large in dimensions.');
            }
            if (prepared.busy) {
                return common.returnResult(false, 503, 'The server is busy processing other images. Please try again in a moment.');
            }
        } else {
            prepared = prepareAsIs(mediaType, file, contentCheck.format, originalName);
        }

        let stored;
        try {
            stored = await getProvider(provider).upload(
                prepared.source,
                buildStorageMeta({
                    vendorId,
                    mediaType,
                    moduleKey,
                    mimeType: prepared.fields.mimeType,
                    format: prepared.fields.format,
                    contentDisposition: prepared.contentDisposition
                }),
                credentials
            );
        } catch (uploadError) {
            logger.logWarning('Upload to storage failed', { vendorId, mediaType, moduleKey, provider, error: uploadError });
            return common.returnResult(false, 502, `The ${typeLabel} could not be saved to ${storageCredentialsService.getProviderLabel(provider)}. Please try again, or contact the website administrator if it keeps failing.`);
        }

        return common.returnResult(true, 200, 'File stored', {
            fields: {
                ...prepared.fields,
                provider,
                storageAccount,
                url: stored.url,
                key: stored.key,
                originalName
            }
        });
    } catch (error) {
        throw error;
    }
};

// What the response contains for one upload.
const toResponse = (asset, mediaType, isAdmin) => {
    try {
        const fields = getFields(mediaType, isAdmin).split(' ');
        return Object.fromEntries(fields.map((field) => [field, asset[field] ?? null]));
    } catch (error) {
        throw error;
    }
};

// =============================================================================
// Module hooks - what a module that uses uploads needs to know or decide.
// The module services are required lazily: they require this one.
// =============================================================================

const isBannerModule = (mediaType, moduleKey) => {
    try {
        return (mediaType === MEDIA_TYPES.IMAGE && moduleKey === IMAGE_MODULES.bannerImage.key)
            || (mediaType === MEDIA_TYPES.VIDEO && moduleKey === VIDEO_MODULES.bannerVideo.key);
    } catch (error) {
        throw error;
    }
};

const isPageContentModule = (mediaType, moduleKey) => {
    try {
        return mediaType === MEDIA_TYPES.IMAGE && moduleKey === IMAGE_MODULES.pageContentImage.key;
    } catch (error) {
        throw error;
    }
};

// Keeps other modules in sync when one of their uploads changes.
const notifyModule = async (event, { vendorId, mediaType, moduleKey, mediaId, actorId }) => {
    try {
        if (mediaType === MEDIA_TYPES.IMAGE && moduleKey === IMAGE_MODULES.companyLogo.key) {
            const companySettingsService = require('./companySettingsService');
            if (event === 'replaced') await companySettingsService.onLogoImageReplaced(vendorId);
            if (event === 'deleted') await companySettingsService.onLogoImageDeleted(vendorId, mediaId, actorId);
        }
        if (isBannerModule(mediaType, moduleKey) && event === 'replaced') {
            await require('./bannerService').onBannerMediaReplaced(vendorId);
        }
        if (isPageContentModule(mediaType, moduleKey) && event === 'replaced') {
            await require('./pageContentService').onMediaReplaced(vendorId);
        }
    } catch (error) {
        throw error;
    }
};

// May this vendor upload (create) or replace (update) a file of this module
// right now? Runs before the file is read (checkMediaModuleAccess), so a
// refused upload costs no bandwidth or disk.
//   - the module's enabledField (e.g. banner videos) must be on in CompanyMaster
//   - a module may limit how many uploads it uses (banner videos)
const checkModuleUpload = async ({ vendorId, mediaType, moduleKey, isReplace, companyMaster }) => {
    try {
        const mediaModule = MEDIA_TYPE_CONFIG[mediaType].modules[moduleKey];
        if (mediaModule.enabledField && companyMaster?.[mediaModule.enabledField] !== true) {
            return common.returnResult(false, 403, `${mediaModule.label} uploads are not included in your plan.`);
        }
        // A replacement keeps the same upload, so it never changes a count.
        if (!isReplace && mediaType === MEDIA_TYPES.VIDEO && moduleKey === VIDEO_MODULES.bannerVideo.key) {
            return await require('./bannerService').checkVideoUpload(vendorId, companyMaster);
        }
        return common.returnResult(true, 200, 'Upload allowed');
    } catch (error) {
        throw error;
    }
};

// An upload still used by a module record (e.g. a banner) can't be deleted
// on its own - the record would point to nothing.
const isMediaInUse = async (vendorId, mediaType, moduleKey, mediaId) => {
    try {
        if (isBannerModule(mediaType, moduleKey)) {
            return await require('./bannerService').isMediaInUse(vendorId, mediaId);
        }
        if (isPageContentModule(mediaType, moduleKey)) {
            return await require('./pageContentService').isMediaInUse(vendorId, mediaId);
        }
        return false;
    } catch (error) {
        throw error;
    }
};

const notFound = (mediaType) => {
    try {
        return common.returnResult(false, 404, `${MEDIA_TYPE_CONFIG[mediaType].label} not found`);
    } catch (error) {
        throw error;
    }
};

// =============================================================================
// Public API
// =============================================================================

// One page of a module's active uploads of one type, newest first.
const listMedia = async (vendorId, mediaType, { module: moduleKey, page, limit }, isAdmin) => {
    try {
        const { modules } = MEDIA_TYPE_CONFIG[mediaType];
        if (!Object.hasOwn(modules, moduleKey)) {
            const allowed = Object.keys(modules);
            return common.returnResult(false, 400, allowed.length
                ? `Module must be one of: ${allowed.join(', ')}`
                : `No module accepts ${mediaType} uploads yet`);
        }

        const filter = { vendorId, mediaType, module: moduleKey, status: STATUS.ACTIVE };
        const [items, total] = await Promise.all([
            MediaAsset.find(filter)
                .select(getFields(mediaType, isAdmin))
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            MediaAsset.countDocuments(filter)
        ]);

        return common.returnResult(true, 200, `${MEDIA_TYPE_CONFIG[mediaType].label}s fetched successfully`, {
            items: items.map((item) => toResponse(item, mediaType, isAdmin)),
            pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
        });
    } catch (error) {
        throw error;
    }
};

const getMedia = async (vendorId, mediaType, mediaId, isAdmin) => {
    try {
        const asset = await MediaAsset.findOne({ _id: mediaId, vendorId, mediaType, status: STATUS.ACTIVE })
            .select(getFields(mediaType, isAdmin))
            .lean();
        if (!asset) return notFound(mediaType);
        return common.returnResult(true, 200, `${MEDIA_TYPE_CONFIG[mediaType].label} fetched successfully`, {
            media: toResponse(asset, mediaType, isAdmin)
        });
    } catch (error) {
        throw error;
    }
};

const uploadMedia = async ({ vendorId, mediaType, moduleKey, file, actorId, websiteMaster, companyMaster }) => {
    try {
        const config = MEDIA_TYPE_CONFIG[mediaType];
        // No upload count limit here: a module that limits how many uploads
        // it keeps checks that itself (with its own CompanyMaster field).
        const storedResult = await processAndStore({ vendorId, mediaType, moduleKey, file, websiteMaster, companyMaster });
        if (!storedResult.isSuccess) return storedResult;
        const { fields } = storedResult.meta;

        let asset;
        try {
            asset = await MediaAsset.create({ ...fields, vendorId, mediaType, module: moduleKey, ...audit.createAudit(actorId) });
        } catch (dbError) {
            // Don't leave a file in storage that nothing points to.
            await deleteStoredFile(vendorId, { ...fields, mediaType });
            throw dbError;
        }

        logger.logInfo(`${config.label} uploaded`, { vendorId, mediaType, module: moduleKey, mediaId: asset._id, provider: fields.provider });
        return common.returnResult(true, 201, `${config.label} uploaded successfully`, {
            media: toResponse(asset.toObject(), mediaType, true)
        });
    } catch (error) {
        throw error;
    }
};

// Replaces the file of an existing upload; its id stays the same, so whatever
// uses it (e.g. the company logo) shows the new file.
const replaceMedia = async ({ vendorId, mediaType, moduleKey, mediaId, file, actorId, websiteMaster, companyMaster }) => {
    try {
        const config = MEDIA_TYPE_CONFIG[mediaType];
        const filter = { _id: mediaId, vendorId, mediaType, module: moduleKey, status: STATUS.ACTIVE };
        const existing = await MediaAsset.findOne(filter).select('mediaType provider storageAccount key').lean();
        if (!existing) return notFound(mediaType);

        const storedResult = await processAndStore({ vendorId, mediaType, moduleKey, file, websiteMaster, companyMaster });
        if (!storedResult.isSuccess) return storedResult;
        const { fields } = storedResult.meta;

        const updated = await MediaAsset.findOneAndUpdate(
            filter,
            { $set: { ...fields, ...audit.updateAudit(actorId) } },
            { returnDocument: 'after', runValidators: true }
        ).select(getFields(mediaType, true)).lean();

        if (!updated) {
            // Deleted while we were uploading.
            await deleteStoredFile(vendorId, { ...fields, mediaType });
            return notFound(mediaType);
        }

        // The new file is live; failing to remove the old one only leaves an
        // unused file (logged), so it doesn't fail the request.
        await deleteStoredFile(vendorId, { ...existing, _id: mediaId });
        await notifyModule('replaced', { vendorId, mediaType, moduleKey, mediaId, actorId });

        logger.logInfo(`${config.label} replaced`, { vendorId, mediaType, module: moduleKey, mediaId, provider: fields.provider });
        return common.returnResult(true, 200, `${config.label} replaced successfully`, {
            media: toResponse(updated, mediaType, true)
        });
    } catch (error) {
        throw error;
    }
};

// Removes the file from storage, then soft-deletes the record. If storage
// can't be reached the record is kept, so the delete can be retried.
const deleteMedia = async ({ vendorId, mediaType, moduleKey, mediaId, actorId }) => {
    try {
        const config = MEDIA_TYPE_CONFIG[mediaType];
        const filter = { _id: mediaId, vendorId, mediaType, module: moduleKey, status: STATUS.ACTIVE };
        const [asset, inUse] = await Promise.all([
            MediaAsset.findOne(filter).select('mediaType provider storageAccount key').lean(),
            isMediaInUse(vendorId, mediaType, moduleKey, mediaId)
        ]);
        if (!asset) return notFound(mediaType);
        if (inUse) {
            return common.returnResult(false, 409, `This ${config.label.toLowerCase()} is in use. Delete or change what uses it instead.`);
        }

        const fileDeleted = await deleteStoredFile(vendorId, asset);
        if (!fileDeleted) {
            return common.returnResult(false, 502, `The ${config.label.toLowerCase()} could not be removed from storage. Please try again.`);
        }

        const result = await common.softDelete(MediaAsset, mediaId, actorId, vendorId, {
            label: config.label, key: 'media', filter, select: '_id'
        });
        if (!result.isSuccess) return result;

        await notifyModule('deleted', { vendorId, mediaType, moduleKey, mediaId, actorId });

        logger.logInfo(`${config.label} deleted`, { vendorId, mediaType, module: moduleKey, mediaId });
        return common.returnResult(true, 200, `${config.label} deleted successfully`);
    } catch (error) {
        throw error;
    }
};

// For modules that point to an upload (e.g. CompanySettings.companyLogo):
// true when it is the vendor's active upload of that type and module.
const isActiveModuleMedia = async (vendorId, mediaType, moduleKey, mediaId) => {
    try {
        if (!common.isValidObjectId(mediaId)) return false;
        return !!(await MediaAsset.exists({ _id: mediaId, vendorId, mediaType, module: moduleKey, status: STATUS.ACTIVE }));
    } catch (error) {
        throw error;
    }
};

module.exports = {
    resolveMediaLimits,
    listMedia,
    getMedia,
    uploadMedia,
    replaceMedia,
    deleteMedia,
    isActiveModuleMedia,
    deleteStoredFile,
    checkModuleUpload
};
