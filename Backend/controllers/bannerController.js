const bannerService = require('../services/bannerService');
const logger = require('../utils/logger');
const common = require('../utils/common');
const { getVendorConfig } = require('../middlewares/ensureVendorDataCached');

// Public - the website's banners (no login).
const getPublicBanners = async (req, res) => {
    try {
        const result = await bannerService.getPublicBanners(req.vendorId, getVendorConfig(req));
        return common.sendResult(res, result, result.meta.banners);
    } catch (error) {
        logger.logException('Exception in bannerController.getPublicBanners', { vendorId: req.vendorId, error });
    }
};

const getSummary = async (req, res) => {
    try {
        const result = await bannerService.getSummary(req.vendorId, getVendorConfig(req));
        return common.sendResult(res, result, result.meta.summary);
    } catch (error) {
        logger.logException('Exception in bannerController.getSummary', { vendorId: req.vendorId, error });
    }
};

const listBanners = async (req, res) => {
    try {
        const result = await bannerService.listBanners(req.vendorId, req.query, getVendorConfig(req));
        return common.sendResult(res, result, { banners: result.meta.banners, pagination: result.meta.pagination });
    } catch (error) {
        logger.logException('Exception in bannerController.listBanners', { vendorId: req.vendorId, error });
    }
};

const lookupBanners = async (req, res) => {
    try {
        const result = await bannerService.lookupBanners(req.vendorId, req.query, getVendorConfig(req));
        return common.sendResult(res, result, result.meta.banners);
    } catch (error) {
        logger.logException('Exception in bannerController.lookupBanners', { vendorId: req.vendorId, error });
    }
};

const previewPrecedence = async (req, res) => {
    try {
        const result = await bannerService.previewPrecedence(req.vendorId, req.query);
        return common.sendResult(res, result, result.meta.preview);
    } catch (error) {
        logger.logException('Exception in bannerController.previewPrecedence', { vendorId: req.vendorId, error });
    }
};

const getBanner = async (req, res) => {
    try {
        const result = await bannerService.getBanner(req.vendorId, req.params.bannerId, getVendorConfig(req));
        return common.sendResult(res, result, result.meta.banner);
    } catch (error) {
        logger.logException('Exception in bannerController.getBanner', { vendorId: req.vendorId, bannerId: req.params?.bannerId, error });
    }
};

const createBanner = async (req, res) => {
    try {
        const result = await bannerService.createBanner(req.vendorId, req.body, req.user._id, getVendorConfig(req));
        return common.sendResult(res, result, result.meta.banner);
    } catch (error) {
        logger.logException('Exception in bannerController.createBanner', { vendorId: req.vendorId, error });
    }
};

const updateBanner = async (req, res) => {
    try {
        const result = await bannerService.updateBanner(
            req.vendorId, req.params.bannerId, req.body, req.user._id, getVendorConfig(req)
        );
        return common.sendResult(res, result, result.meta.banner);
    } catch (error) {
        logger.logException('Exception in bannerController.updateBanner', { vendorId: req.vendorId, bannerId: req.params?.bannerId, error });
    }
};

const makeDefault = async (req, res) => {
    try {
        const result = await bannerService.makeDefault(req.vendorId, req.params.bannerId, req.user._id, getVendorConfig(req));
        return common.sendResult(res, result);
    } catch (error) {
        logger.logException('Exception in bannerController.makeDefault', { vendorId: req.vendorId, bannerId: req.params?.bannerId, error });
    }
};

const changeBannerStatus = async (req, res) => {
    try {
        const result = await bannerService.changeBannerStatus(
            req.vendorId, req.params.bannerId, req.body.status, req.user._id, getVendorConfig(req)
        );
        return common.sendResult(res, result, result.meta.banner);
    } catch (error) {
        logger.logException('Exception in bannerController.changeBannerStatus', { vendorId: req.vendorId, bannerId: req.params?.bannerId, error });
    }
};

const changeBannerPrecedence = async (req, res) => {
    try {
        const result = await bannerService.changeBannerPrecedence(
            req.vendorId, req.params.bannerId, req.body.precedence, req.user._id, getVendorConfig(req)
        );
        return common.sendResult(res, result, { precedence: result.meta.precedence });
    } catch (error) {
        logger.logException('Exception in bannerController.changeBannerPrecedence', { vendorId: req.vendorId, bannerId: req.params?.bannerId, error });
    }
};

const deleteBanner = async (req, res) => {
    try {
        const result = await bannerService.deleteBanner(
            req.vendorId, req.params.bannerId, req.query.newDefaultId, req.user._id, getVendorConfig(req)
        );
        return common.sendResult(res, result);
    } catch (error) {
        logger.logException('Exception in bannerController.deleteBanner', { vendorId: req.vendorId, bannerId: req.params?.bannerId, error });
    }
};

module.exports = {
    getPublicBanners,
    getSummary,
    listBanners,
    lookupBanners,
    previewPrecedence,
    getBanner,
    createBanner,
    updateBanner,
    makeDefault,
    changeBannerStatus,
    changeBannerPrecedence,
    deleteBanner
};
