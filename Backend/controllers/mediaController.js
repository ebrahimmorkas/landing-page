const mediaService = require('../services/mediaService');
const logger = require('../utils/logger');
const common = require('../utils/common');
const { getActorId } = require('../utils/audit');
const { USER_ROLES } = require('../constants/authConstants');

// Images, videos and files (/api/media/:mediaType/...). The vendor comes from
// req.vendorId (set from the request's domain by the vendorDetection
// middleware), never from the body or URL.

// Admin-panel users get extra fields (original name, sizes, date).
const isAdminUser = (req) => {
    try {
        return req.user?.role === USER_ROLES.VENDOR;
    } catch (error) {
        throw error;
    }
};

const listMedia = async (req, res) => {
    try {
        const result = await mediaService.listMedia(req.vendorId, req.params.mediaType, req.query, isAdminUser(req));
        return common.sendResult(res, result, result.meta);
    } catch (error) {
        logger.logException('Exception in mediaController.listMedia', { vendorId: req.vendorId, error });
    }
};

const getMedia = async (req, res) => {
    try {
        const result = await mediaService.getMedia(req.vendorId, req.params.mediaType, req.params.mediaId, isAdminUser(req));
        return common.sendResult(res, result, result.meta.media);
    } catch (error) {
        logger.logException('Exception in mediaController.getMedia', { vendorId: req.vendorId, error });
    }
};

const uploadMedia = async (req, res) => {
    try {
        const result = await mediaService.uploadMedia({
            vendorId: req.vendorId,
            mediaType: req.params.mediaType,
            moduleKey: req.params.module,
            file: req.file,
            actorId: getActorId(req),
            websiteMaster: req.websiteMasterData,
            companyMaster: req.companyMasterData
        });
        return common.sendResult(res, result, result.meta.media);
    } catch (error) {
        logger.logException('Exception in mediaController.uploadMedia', { vendorId: req.vendorId, error });
    }
};

const replaceMedia = async (req, res) => {
    try {
        const result = await mediaService.replaceMedia({
            vendorId: req.vendorId,
            mediaType: req.params.mediaType,
            moduleKey: req.params.module,
            mediaId: req.params.mediaId,
            file: req.file,
            actorId: getActorId(req),
            websiteMaster: req.websiteMasterData,
            companyMaster: req.companyMasterData
        });
        return common.sendResult(res, result, result.meta.media);
    } catch (error) {
        logger.logException('Exception in mediaController.replaceMedia', { vendorId: req.vendorId, error });
    }
};

const deleteMedia = async (req, res) => {
    try {
        const result = await mediaService.deleteMedia({
            vendorId: req.vendorId,
            mediaType: req.params.mediaType,
            moduleKey: req.params.module,
            mediaId: req.params.mediaId,
            actorId: getActorId(req)
        });
        return common.sendResult(res, result);
    } catch (error) {
        logger.logException('Exception in mediaController.deleteMedia', { vendorId: req.vendorId, error });
    }
};

module.exports = {
    listMedia,
    getMedia,
    uploadMedia,
    replaceMedia,
    deleteMedia
};
