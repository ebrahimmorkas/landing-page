const userManagementService = require('../services/userManagementService');
const logger = require('../utils/logger');
const common = require('../utils/common');
const { getVendorConfig } = require('../middlewares/loadVendorConfig');

const listAdminUsers = async (req, res) => {
    try {
        const vendorId = req.vendorId;
        const result = await userManagementService.listAdminUsers(vendorId);
        return common.sendResult(res, result, result.meta.users);
    } catch (error) {
        logger.logException('Exception in userManagementController.listAdminUsers', { vendorId: req.vendorId, error });
    }
};

const getAdminUser = async (req, res) => {
    try {
        const vendorId = req.vendorId;
        const { userId } = req.params;
        const result = await userManagementService.getAdminUser(vendorId, userId);
        return common.sendResult(res, result, result.meta.user);
    } catch (error) {
        logger.logException('Exception in userManagementController.getAdminUser', { vendorId: req.vendorId, userId: req.params?.userId, error });
    }
};

const createAdminUser = async (req, res) => {
    try {
        const vendorId = req.vendorId;
        const result = await userManagementService.createAdminUser(req.body, vendorId, req.user, getVendorConfig(req));
        return common.sendResult(res, result, result.meta.user);
    } catch (error) {
        logger.logException('Exception in userManagementController.createAdminUser', { vendorId: req.vendorId, email: req.body?.email, error });
    }
};

const updateAdminUser = async (req, res) => {
    try {
        const vendorId = req.vendorId;
        const { userId } = req.params;
        const result = await userManagementService.updateAdminUser(vendorId, userId, req.body, req.user, getVendorConfig(req));
        return common.sendResult(res, result, result.meta.user);
    } catch (error) {
        logger.logException('Exception in userManagementController.updateAdminUser', { vendorId: req.vendorId, userId: req.params?.userId, error });
    }
};

const changeAdminUserStatus = async (req, res) => {
    try {
        const vendorId = req.vendorId;
        const { userId } = req.params;
        const result = await userManagementService.changeAdminUserStatus(vendorId, userId, req.body.status, req.user);
        return common.sendResult(res, result, result.meta.user);
    } catch (error) {
        logger.logException('Exception in userManagementController.changeAdminUserStatus', { vendorId: req.vendorId, userId: req.params?.userId, error });
    }
};

const deleteAdminUser = async (req, res) => {
    try {
        const vendorId = req.vendorId;
        const { userId } = req.params;
        const result = await userManagementService.deleteAdminUser(vendorId, userId, req.user);
        return common.sendResult(res, result);
    } catch (error) {
        logger.logException('Exception in userManagementController.deleteAdminUser', { vendorId: req.vendorId, userId: req.params?.userId, error });
    }
};

module.exports = {
    listAdminUsers,
    getAdminUser,
    createAdminUser,
    updateAdminUser,
    changeAdminUserStatus,
    deleteAdminUser
};
