const roleMasterService = require('../services/roleMasterService');
const logger = require('../utils/logger');
const common = require('../utils/common');
const { getVendorConfig } = require('../middlewares/ensureVendorDataCached');

const getAssignableModules = async (req, res) => {
    try {
        const result = await roleMasterService.getAssignableModules(getVendorConfig(req));
        return common.sendResult(res, result, result.meta.modules);
    } catch (error) {
        logger.logException('Exception in roleMasterController.getAssignableModules', { vendorId: req.vendorId, error });
    }
};

const listRoles = async (req, res) => {
    try {
        const vendorId = req.vendorId;
        const result = await roleMasterService.listRoles(vendorId, req.query);
        return common.sendResult(res, result, { roles: result.meta.roles, pagination: result.meta.pagination });
    } catch (error) {
        logger.logException('Exception in roleMasterController.listRoles', { vendorId: req.vendorId, error });
    }
};

const getRole = async (req, res) => {
    try {
        const vendorId = req.vendorId;
        const { roleId } = req.params;
        const result = await roleMasterService.getRole(vendorId, roleId);
        return common.sendResult(res, result, result.meta.role);
    } catch (error) {
        logger.logException('Exception in roleMasterController.getRole', { vendorId: req.vendorId, roleId: req.params?.roleId, error });
    }
};

const createRole = async (req, res) => {
    try {
        const vendorId = req.vendorId;
        const result = await roleMasterService.createRole(req.body, vendorId, req.user, getVendorConfig(req));
        return common.sendResult(res, result, result.meta.role);
    } catch (error) {
        logger.logException('Exception in roleMasterController.createRole', { vendorId: req.vendorId, error });
    }
};

const updateRole = async (req, res) => {
    try {
        const vendorId = req.vendorId;
        const { roleId } = req.params;
        const result = await roleMasterService.updateRole(vendorId, roleId, req.body, req.user, getVendorConfig(req));
        return common.sendResult(res, result, result.meta.role);
    } catch (error) {
        logger.logException('Exception in roleMasterController.updateRole', { vendorId: req.vendorId, roleId: req.params?.roleId, error });
    }
};

const changeRoleStatus = async (req, res) => {
    try {
        const vendorId = req.vendorId;
        const { roleId } = req.params;
        const result = await roleMasterService.changeRoleStatus(vendorId, roleId, req.body.status, req.user);
        return common.sendResult(res, result, result.meta.role);
    } catch (error) {
        logger.logException('Exception in roleMasterController.changeRoleStatus', { vendorId: req.vendorId, roleId: req.params?.roleId, error });
    }
};

const deleteRole = async (req, res) => {
    try {
        const vendorId = req.vendorId;
        const { roleId } = req.params;
        const result = await roleMasterService.deleteRole(vendorId, roleId, req.user);
        return common.sendResult(res, result);
    } catch (error) {
        logger.logException('Exception in roleMasterController.deleteRole', { vendorId: req.vendorId, roleId: req.params?.roleId, error });
    }
};

module.exports = {
    getAssignableModules,
    listRoles,
    getRole,
    createRole,
    updateRole,
    changeRoleStatus,
    deleteRole
};
