const vendorService = require('../services/vendorService');
const logger = require('../utils/logger');
const common = require('../utils/common');
const { getActorId } = require('../utils/audit');

// Platform-owner routes: the vendor comes from the URL (:vendorId).

const listVendors = async (req, res) => {
    try {
        const result = await vendorService.listVendors();
        return common.sendResult(res, result, result.meta.vendors);
    } catch (error) {
        logger.logException('Exception in vendorController.listVendors', { error });
    }
};

const getVendor = async (req, res) => {
    try {
        const { vendorId } = req.params;
        const result = await vendorService.getVendor(vendorId);
        return common.sendResult(res, result, result.meta.vendor);
    } catch (error) {
        logger.logException('Exception in vendorController.getVendor', { vendorId: req.params?.vendorId, error });
    }
};

const createVendor = async (req, res) => {
    try {
        const result = await vendorService.createVendor(req.body, getActorId(req));
        return common.sendResult(res, result, result.meta.vendor);
    } catch (error) {
        logger.logException('Exception in vendorController.createVendor', { error });
    }
};

const updateVendor = async (req, res) => {
    try {
        const { vendorId } = req.params;
        const result = await vendorService.updateVendor(vendorId, req.body, getActorId(req));
        return common.sendResult(res, result, result.meta.vendor);
    } catch (error) {
        logger.logException('Exception in vendorController.updateVendor', { vendorId: req.params?.vendorId, error });
    }
};

const changeVendorStatus = async (req, res) => {
    try {
        const { vendorId } = req.params;
        const result = await vendorService.changeVendorStatus(vendorId, req.body.status, getActorId(req));
        return common.sendResult(res, result, result.meta.vendor);
    } catch (error) {
        logger.logException('Exception in vendorController.changeVendorStatus', { vendorId: req.params?.vendorId, error });
    }
};

const deleteVendor = async (req, res) => {
    try {
        const { vendorId } = req.params;
        const result = await vendorService.deleteVendor(vendorId, getActorId(req));
        return common.sendResult(res, result);
    } catch (error) {
        logger.logException('Exception in vendorController.deleteVendor', { vendorId: req.params?.vendorId, error });
    }
};

module.exports = {
    listVendors,
    getVendor,
    createVendor,
    updateVendor,
    changeVendorStatus,
    deleteVendor
};
