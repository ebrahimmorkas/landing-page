const companySettingsService = require('../services/companySettingsService');
const logger = require('../utils/logger');
const common = require('../utils/common');
const { getActorId } = require('../utils/audit');
const { getVendorConfig } = require('../middlewares/ensureVendorDataCached');

// Vendor routes: the vendor comes from req.vendorId (set from the request's
// domain by the vendorDetection middleware), never from the body or URL.

const getPublicCompanySettings = async (req, res) => {
    try {
        const vendorId = req.vendorId;
        const result = await companySettingsService.getPublicCompanySettings(vendorId);
        return common.sendResult(res, result, result.meta.companySettings);
    } catch (error) {
        logger.logException('Exception in companySettingsController.getPublicCompanySettings', { vendorId: req.vendorId, error });
    }
};

const getSummary = async (req, res) => {
    try {
        const result = companySettingsService.getSummary(getVendorConfig(req));
        return common.sendResult(res, result, result.meta.summary);
    } catch (error) {
        logger.logException('Exception in companySettingsController.getSummary', { vendorId: req.vendorId, error });
    }
};

const getCompanySettings = async (req, res) => {
    try {
        const vendorId = req.vendorId;
        const result = await companySettingsService.getCompanySettings(vendorId);
        return common.sendResult(res, result, result.meta.companySettings);
    } catch (error) {
        logger.logException('Exception in companySettingsController.getCompanySettings', { vendorId: req.vendorId, error });
    }
};

const createCompanySettings = async (req, res) => {
    try {
        const vendorId = req.vendorId;
        const result = await companySettingsService.createCompanySettings(vendorId, req.body, getActorId(req));
        return common.sendResult(res, result, result.meta.companySettings);
    } catch (error) {
        logger.logException('Exception in companySettingsController.createCompanySettings', { vendorId: req.vendorId, error });
    }
};

const updateCompanySettings = async (req, res) => {
    try {
        const vendorId = req.vendorId;
        const result = await companySettingsService.updateCompanySettings(vendorId, req.body, getActorId(req));
        return common.sendResult(res, result, result.meta.companySettings);
    } catch (error) {
        logger.logException('Exception in companySettingsController.updateCompanySettings', { vendorId: req.vendorId, error });
    }
};

const changeCompanySettingsStatus = async (req, res) => {
    try {
        const vendorId = req.vendorId;
        const result = await companySettingsService.changeCompanySettingsStatus(vendorId, req.body.status, getActorId(req));
        return common.sendResult(res, result, result.meta.companySettings);
    } catch (error) {
        logger.logException('Exception in companySettingsController.changeCompanySettingsStatus', { vendorId: req.vendorId, error });
    }
};

const deleteCompanySettings = async (req, res) => {
    try {
        const vendorId = req.vendorId;
        const result = await companySettingsService.deleteCompanySettings(vendorId, getActorId(req));
        return common.sendResult(res, result);
    } catch (error) {
        logger.logException('Exception in companySettingsController.deleteCompanySettings', { vendorId: req.vendorId, error });
    }
};

module.exports = {
    getPublicCompanySettings,
    getSummary,
    getCompanySettings,
    createCompanySettings,
    updateCompanySettings,
    changeCompanySettingsStatus,
    deleteCompanySettings
};
