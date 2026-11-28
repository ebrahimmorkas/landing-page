const announcementService = require('../services/announcementService');
const logger = require('../utils/logger');
const common = require('../utils/common');
const { getVendorConfig } = require('../middlewares/ensureVendorDataCached');

// Public - the website's announcements (no login).
const getPublicAnnouncements = async (req, res) => {
    try {
        const result = await announcementService.getPublicAnnouncements(req.vendorId, getVendorConfig(req));
        return common.sendResult(res, result, result.meta.announcements);
    } catch (error) {
        logger.logException('Exception in announcementController.getPublicAnnouncements', { vendorId: req.vendorId, error });
    }
};

const getSummary = async (req, res) => {
    try {
        const result = await announcementService.getSummary(req.vendorId, getVendorConfig(req));
        return common.sendResult(res, result, result.meta.summary);
    } catch (error) {
        logger.logException('Exception in announcementController.getSummary', { vendorId: req.vendorId, error });
    }
};

const listAnnouncements = async (req, res) => {
    try {
        const result = await announcementService.listAnnouncements(req.vendorId, req.query);
        return common.sendResult(res, result, { announcements: result.meta.announcements, pagination: result.meta.pagination });
    } catch (error) {
        logger.logException('Exception in announcementController.listAnnouncements', { vendorId: req.vendorId, error });
    }
};

const lookupAnnouncements = async (req, res) => {
    try {
        const result = await announcementService.lookupAnnouncements(req.vendorId, req.query);
        return common.sendResult(res, result, result.meta.announcements);
    } catch (error) {
        logger.logException('Exception in announcementController.lookupAnnouncements', { vendorId: req.vendorId, error });
    }
};

const previewPrecedence = async (req, res) => {
    try {
        const result = await announcementService.previewPrecedence(req.vendorId, req.query);
        return common.sendResult(res, result, result.meta.preview);
    } catch (error) {
        logger.logException('Exception in announcementController.previewPrecedence', { vendorId: req.vendorId, error });
    }
};

const getAnnouncement = async (req, res) => {
    try {
        const result = await announcementService.getAnnouncement(req.vendorId, req.params.announcementId);
        return common.sendResult(res, result, result.meta.announcement);
    } catch (error) {
        logger.logException('Exception in announcementController.getAnnouncement', { vendorId: req.vendorId, announcementId: req.params?.announcementId, error });
    }
};

const createAnnouncement = async (req, res) => {
    try {
        const result = await announcementService.createAnnouncement(req.vendorId, req.body, req.user._id, getVendorConfig(req));
        return common.sendResult(res, result, result.meta.announcement);
    } catch (error) {
        logger.logException('Exception in announcementController.createAnnouncement', { vendorId: req.vendorId, error });
    }
};

const updateAnnouncement = async (req, res) => {
    try {
        const result = await announcementService.updateAnnouncement(
            req.vendorId, req.params.announcementId, req.body, req.user._id, getVendorConfig(req)
        );
        return common.sendResult(res, result, result.meta.announcement);
    } catch (error) {
        logger.logException('Exception in announcementController.updateAnnouncement', { vendorId: req.vendorId, announcementId: req.params?.announcementId, error });
    }
};

const makeDefault = async (req, res) => {
    try {
        const result = await announcementService.makeDefault(req.vendorId, req.params.announcementId, req.user._id);
        return common.sendResult(res, result);
    } catch (error) {
        logger.logException('Exception in announcementController.makeDefault', { vendorId: req.vendorId, announcementId: req.params?.announcementId, error });
    }
};

const changeAnnouncementStatus = async (req, res) => {
    try {
        const result = await announcementService.changeAnnouncementStatus(
            req.vendorId, req.params.announcementId, req.body.status, req.user._id
        );
        return common.sendResult(res, result, result.meta.announcement);
    } catch (error) {
        logger.logException('Exception in announcementController.changeAnnouncementStatus', { vendorId: req.vendorId, announcementId: req.params?.announcementId, error });
    }
};

const changeAnnouncementPrecedence = async (req, res) => {
    try {
        const result = await announcementService.changeAnnouncementPrecedence(
            req.vendorId, req.params.announcementId, req.body.precedence, req.user._id
        );
        return common.sendResult(res, result, { precedence: result.meta.precedence });
    } catch (error) {
        logger.logException('Exception in announcementController.changeAnnouncementPrecedence', { vendorId: req.vendorId, announcementId: req.params?.announcementId, error });
    }
};

const deleteAnnouncement = async (req, res) => {
    try {
        const result = await announcementService.deleteAnnouncement(
            req.vendorId, req.params.announcementId, req.query.newDefaultId, req.user._id
        );
        return common.sendResult(res, result);
    } catch (error) {
        logger.logException('Exception in announcementController.deleteAnnouncement', { vendorId: req.vendorId, announcementId: req.params?.announcementId, error });
    }
};

module.exports = {
    getPublicAnnouncements,
    getSummary,
    listAnnouncements,
    lookupAnnouncements,
    previewPrecedence,
    getAnnouncement,
    createAnnouncement,
    updateAnnouncement,
    makeDefault,
    changeAnnouncementStatus,
    changeAnnouncementPrecedence,
    deleteAnnouncement
};
