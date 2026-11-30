const PageContent = require('../models/PageContent');
const MediaAsset = require('../models/MediaAsset');
const layoutMasterService = require('./layoutMasterService');
const mediaService = require('./mediaService');
const redisService = require('./redisService');
const redisKeys = require('../utils/redisKeys');
const layoutTree = require('../utils/layoutTree');
const logger = require('../utils/logger');
const common = require('../utils/common');
const audit = require('../utils/audit');
const { STATUS } = require('../constants/statusConstants');
const { MEDIA_TYPES, IMAGE_MODULES } = require('../constants/mediaConstants');
const { CONTENT_IMAGE_FIELDS, INTERNAL_LINK_PATTERN, LAYOUT_LIMITS } = require('../constants/layoutConstants');

const PUBLIC_CACHE_TTL_SECONDS = 3600;
const IMAGE_MODULE = IMAGE_MODULES.pageContentImage.key;
const IMAGE_FIELDS = '_id url width height';
const OPTIONS = { label: 'Content', key: 'pageContent' };

// =============================================================================
// Helpers
// =============================================================================

const clearPublicCache = async (vendorId) => {
    try {
        await redisService.del(redisKeys.publicPageContent(vendorId));
    } catch (error) {
        throw error;
    }
};

// The image ids inside one component's data.
const collectImageIds = (component, data) => {
    try {
        return (CONTENT_IMAGE_FIELDS[component] || [])
            .map((field) => data?.[field])
            .filter((id) => id && common.isValidObjectId(id))
            .map(String);
    } catch (error) {
        throw error;
    }
};

// Every link the vendor entered in one component's data.
const collectLinks = (data) => {
    try {
        return [...(Array.isArray(data?.buttons) ? data.buttons : []), data?.button].filter((item) => item && item.href);
    } catch (error) {
        throw error;
    }
};

// The vendor's active images by id (one query): Map(id -> { _id, url, width, height }).
const loadImages = async (vendorId, ids) => {
    try {
        const uniqueIds = [...new Set(ids.map(String))];
        if (uniqueIds.length === 0) return new Map();
        const images = await MediaAsset.find({
            _id: { $in: uniqueIds },
            vendorId,
            mediaType: MEDIA_TYPES.IMAGE,
            module: IMAGE_MODULE,
            status: STATUS.ACTIVE
        }).select(IMAGE_FIELDS).lean();
        return new Map(images.map((imageDoc) => [String(imageDoc._id), imageDoc]));
    } catch (error) {
        throw error;
    }
};

// data with each image id replaced by the image ({ url, ... }) or null.
const withImages = (component, data, images, isAdmin) => {
    try {
        const result = { ...data };
        for (const field of CONTENT_IMAGE_FIELDS[component] || []) {
            const imageDoc = data?.[field] ? images.get(String(data[field])) : null;
            if (!imageDoc) {
                result[field] = null;
                continue;
            }
            const { _id, url, width, height } = imageDoc;
            result[field] = isAdmin ? { _id, url, width, height } : { url, width, height };
        }
        return result;
    } catch (error) {
        throw error;
    }
};

const isEmptyValue = (value) => {
    try {
        return value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0);
    } catch (error) {
        throw error;
    }
};

const fieldLabel = (field) => {
    try {
        return `${field.charAt(0).toUpperCase()}${field.slice(1)}`;
    } catch (error) {
        throw error;
    }
};

// The fields the node's design shows: the required ones are filled in, and
// at least one has a value (empty content would show nothing).
const checkRequiredFields = (contentNode, data) => {
    try {
        const missing = contentNode.requiredFields.find((field) => isEmptyValue(data?.[field]));
        if (missing) return common.returnResult(false, 400, `${fieldLabel(missing)} is required.`);
        if (contentNode.fields.every((field) => isEmptyValue(data?.[field]))) {
            return common.returnResult(false, 400, 'Fill in at least one field.');
        }
        return common.returnResult(true, 200, 'Required fields are filled in');
    } catch (error) {
        throw error;
    }
};

// Checks the vendor's links point at a page / section of their layout, and
// the images are their own active page-content uploads.
const checkContent = async (vendorId, layout, contentNode, component, data) => {
    try {
        const linkTargets = layoutTree.buildLinkTargets(layout);
        const nodePath = contentNode.pageKey === null
            ? null
            : (layout.pages.find((page) => page.key === contentNode.pageKey)?.path ?? null);
        for (const item of collectLinks(data)) {
            if (INTERNAL_LINK_PATTERN.test(item.href) && !layoutTree.isInternalLinkValid(item.href, linkTargets, nodePath)) {
                return common.returnResult(false, 400, `The link "${item.href}" does not point to a page or section of your website.`);
            }
        }

        const imageIds = collectImageIds(component, data);
        const images = await loadImages(vendorId, imageIds);
        if (imageIds.some((id) => !images.has(id))) {
            return common.returnResult(false, 400, 'The image was not found. Upload it first.');
        }
        return common.returnResult(true, 200, 'Content is valid', { imageIds });
    } catch (error) {
        throw error;
    }
};

// Images no longer used after a save / delete: their files and records are
// removed. The content is already saved, so a failure is only logged.
const deleteUnusedImages = async (vendorId, imageIds, actorId) => {
    try {
        await Promise.all(imageIds.map(async (mediaId) => {
            try {
                const result = await mediaService.deleteMedia({ vendorId, mediaType: MEDIA_TYPES.IMAGE, moduleKey: IMAGE_MODULE, mediaId, actorId });
                if (!result.isSuccess && result.statusCode !== 404) {
                    logger.logWarning('Unused page content image could not be deleted', { vendorId, mediaId, message: result.message });
                }
            } catch (deleteError) {
                logger.logWarning('Unused page content image could not be deleted', { vendorId, mediaId, error: deleteError });
            }
        }));
    } catch (error) {
        throw error;
    }
};

// The content node of the vendor's layout, or a 404 result.
const resolveNode = async (vendorId, nodeId) => {
    try {
        const layout = await layoutMasterService.fetchLayoutByVendorId(vendorId);
        const contentNode = layout ? layoutTree.findContentNode(layout, nodeId) : null;
        if (!contentNode) {
            return { error: common.returnResult(false, 404, 'This section was not found in your website layout.') };
        }
        return { layout, contentNode };
    } catch (error) {
        throw error;
    }
};

// =============================================================================
// Admin panel
// =============================================================================

// Every section of the vendor's layout they can fill in, whether it has
// content yet, the image upload limits and the pages/sections a button may
// link to. Bounded by the layout (at most LAYOUT_LIMITS.MAX_NODES nodes), so
// it is one list, not paginated.
const listContentNodes = async (vendorId, vendorConfig) => {
    try {
        const layout = await layoutMasterService.fetchLayoutByVendorId(vendorId);
        const nodes = layout ? layoutTree.listContentNodes(layout) : [];

        const saved = nodes.length === 0 ? [] : await PageContent.find({
            vendorId,
            nodeId: { $in: nodes.map((node) => node.nodeId) },
            ...audit.notDeleted()
        }).select('nodeId component updatedAt').lean();
        const savedById = new Map(saved.map((doc) => [doc.nodeId, doc]));

        const { maxSizeMB, allowedFormats } = mediaService.resolveMediaLimits(
            MEDIA_TYPES.IMAGE, IMAGE_MODULE, vendorConfig.websiteMaster, vendorConfig.companyMaster
        );
        const linkTargets = layout
            ? layout.pages.slice(0, LAYOUT_LIMITS.MAX_PAGES).map((page) => ({ path: page.path, title: page.title }))
            : [];

        return common.returnResult(true, 200, 'Page content fetched successfully', {
            pageContent: {
                hasLayout: !!layout,
                nodes: nodes.map((node) => {
                    const doc = savedById.get(node.nodeId);
                    // Content saved for another component (the layout changed) counts as empty.
                    const hasContent = !!doc && doc.component === node.component;
                    return { ...node, hasContent, updatedAt: hasContent ? doc.updatedAt : null };
                }),
                image: { maxSizeMB, allowedFormats },
                pages: linkTargets
            }
        });
    } catch (error) {
        throw error;
    }
};

// One section's content, with its images ({ _id, url, ... }). data is null
// when nothing has been saved yet.
const getContent = async (vendorId, nodeId) => {
    try {
        const { error, contentNode } = await resolveNode(vendorId, nodeId);
        if (error) return error;

        const doc = await PageContent.findOne({ vendorId, nodeId, ...audit.notDeleted() }).select('component data updatedAt').lean();
        const data = doc && doc.component === contentNode.component ? doc.data : null;
        const images = data ? await loadImages(vendorId, collectImageIds(contentNode.component, data)) : new Map();

        return common.returnResult(true, 200, 'Content fetched successfully', {
            pageContent: {
                ...contentNode,
                data: data ? withImages(contentNode.component, data, images, true) : null,
                updatedAt: data ? doc.updatedAt : null
            }
        });
    } catch (error) {
        throw error;
    }
};

// Creates or replaces one section's content.
const saveContent = async (vendorId, nodeId, { component, data }, actorId) => {
    try {
        const { error, layout, contentNode } = await resolveNode(vendorId, nodeId);
        if (error) return error;
        if (contentNode.component !== component) {
            return common.returnResult(false, 400, `This section is a ${contentNode.component}, not a ${component}. Reload the page.`);
        }
        const required = checkRequiredFields(contentNode, data);
        if (!required.isSuccess) return required;

        const [check, existing] = await Promise.all([
            checkContent(vendorId, layout, contentNode, component, data),
            PageContent.findOne({ vendorId, nodeId, ...audit.notDeleted() }).select('_id mediaIds').lean()
        ]);
        if (!check.isSuccess) return check;
        const { imageIds } = check.meta;

        try {
            if (existing) {
                await PageContent.updateOne(
                    { _id: existing._id, vendorId },
                    { $set: { component, data, mediaIds: imageIds, ...audit.updateAudit(actorId) } }
                );
            } else {
                await PageContent.create({ vendorId, nodeId, component, data, mediaIds: imageIds, ...audit.createAudit(actorId) });
            }
        } catch (dbError) {
            // Saved at the same moment by someone else.
            if (common.isDuplicateKeyError(dbError)) {
                return common.returnResult(false, 409, 'This section was just saved by someone else. Reload and try again.');
            }
            throw dbError;
        }
        await clearPublicCache(vendorId);

        const kept = new Set(imageIds);
        const unused = (existing?.mediaIds || []).map(String).filter((id) => !kept.has(id));
        if (unused.length > 0) await deleteUnusedImages(vendorId, unused, actorId);

        logger.logInfo('Page content saved', { vendorId, nodeId, component });
        const result = await getContent(vendorId, nodeId);
        return common.returnResult(true, existing ? 200 : 201, 'Content saved successfully', result.meta);
    } catch (error) {
        throw error;
    }
};

// Removes one section's content: the website stops showing the section
// until the vendor fills it in again. Its images are deleted.
const deleteContent = async (vendorId, nodeId, actorId) => {
    try {
        const existing = await PageContent.findOne({ vendorId, nodeId, ...audit.notDeleted() }).select('_id mediaIds').lean();
        if (!existing) return common.returnResult(false, 404, 'This section has no content.');

        const result = await common.softDelete(PageContent, existing._id, actorId, vendorId, OPTIONS);
        if (!result.isSuccess) return result;
        await clearPublicCache(vendorId);
        // A deleted document no longer counts as using its images (isMediaInUse).
        if (existing.mediaIds?.length) await deleteUnusedImages(vendorId, existing.mediaIds.map(String), actorId);

        logger.logInfo('Page content deleted', { vendorId, nodeId });
        return common.returnResult(true, 200, 'Content removed successfully');
    } catch (error) {
        throw error;
    }
};

// =============================================================================
// Public website
// =============================================================================

// Every active content of the vendor with its images: { [nodeId]: { component, data } }.
// Two queries (content, then all its images with $in), cached together.
const findPublicContent = async (vendorId) => {
    try {
        const docs = await PageContent.find({ vendorId, status: STATUS.ACTIVE })
            .select('nodeId component data mediaIds')
            .limit(LAYOUT_LIMITS.MAX_NODES)
            .lean();
        const images = await loadImages(vendorId, docs.flatMap((doc) => doc.mediaIds || []));
        return Object.fromEntries(docs.map((doc) => [
            doc.nodeId,
            { component: doc.component, data: withImages(doc.component, doc.data, images, false) }
        ]));
    } catch (error) {
        throw error;
    }
};

// The content of the nodes in `layout` (content of removed nodes, or saved
// for another component, is left out): { [nodeId]: data }.
const getPublicContentForLayout = async (vendorId, layout) => {
    try {
        const contentNodes = layoutTree.listContentNodes(layout);
        if (contentNodes.length === 0) return {};

        const all = await redisService.getOrSet(
            redisKeys.publicPageContent(vendorId),
            () => findPublicContent(vendorId),
            PUBLIC_CACHE_TTL_SECONDS
        );
        const result = {};
        for (const { nodeId, component } of contentNodes) {
            if (all?.[nodeId]?.component === component) result[nodeId] = all[nodeId].data;
        }
        return result;
    } catch (error) {
        throw error;
    }
};

// =============================================================================
// Media hooks (called by mediaService)
// =============================================================================

// An image used by a content block can't be deleted on its own.
const isMediaInUse = async (vendorId, mediaId) => {
    try {
        return !!(await PageContent.exists({ vendorId, mediaIds: mediaId, ...audit.notDeleted() }));
    } catch (error) {
        throw error;
    }
};

// The file of an image was replaced: the cached public content has its old url.
const onMediaReplaced = async (vendorId) => {
    try {
        await clearPublicCache(vendorId);
    } catch (error) {
        throw error;
    }
};

module.exports = {
    listContentNodes,
    getContent,
    saveContent,
    deleteContent,
    getPublicContentForLayout,
    isMediaInUse,
    onMediaReplaced
};
