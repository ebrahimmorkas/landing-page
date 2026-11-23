const companyMasterService = require('../services/companyMasterService');
const logger = require('../utils/logger');
const common = require('../utils/common');
const { getActorId } = require('../utils/audit');

// Platform-owner routes: the vendor comes from the URL (:vendorId), not from
// the request's domain, because the owner manages every vendor.

const getCompanyMaster = async (req, res) => {
    try {
        const { vendorId } = req.params;
        const result = await companyMasterService.getCompanyMaster(vendorId);
        return common.sendResult(res, result, result.meta.companyMaster);
    } catch (error) {
        logger.logException('Exception in companyMasterController.getCompanyMaster', { vendorId: req.params?.vendorId, error });
    }
};

const createCompanyMaster = async (req, res) => {
    try {
        const { vendorId } = req.params;
        const result = await companyMasterService.createCompanyMaster(vendorId, req.body, getActorId(req));
        return common.sendResult(res, result, result.meta.companyMaster);
    } catch (error) {
        logger.logException('Exception in companyMasterController.createCompanyMaster', { vendorId: req.params?.vendorId, error });
    }
};

const updateCompanyMaster = async (req, res) => {
    try {
        const { vendorId } = req.params;
        const result = await companyMasterService.updateCompanyMaster(vendorId, req.body, getActorId(req));
        return common.sendResult(res, result, result.meta.companyMaster);
    } catch (error) {
        logger.logException('Exception in companyMasterController.updateCompanyMaster', { vendorId: req.params?.vendorId, error });
    }
};

const changeCompanyMasterStatus = async (req, res) => {
    try {
        const { vendorId } = req.params;
        const result = await companyMasterService.changeCompanyMasterStatus(vendorId, req.body.status, getActorId(req));
        return common.sendResult(res, result, result.meta.companyMaster);
    } catch (error) {
        logger.logException('Exception in companyMasterController.changeCompanyMasterStatus', { vendorId: req.params?.vendorId, error });
    }
};

const deleteCompanyMaster = async (req, res) => {
    try {
        const { vendorId } = req.params;
        const result = await companyMasterService.deleteCompanyMaster(vendorId, getActorId(req));
        return common.sendResult(res, result);
    } catch (error) {
        logger.logException('Exception in companyMasterController.deleteCompanyMaster', { vendorId: req.params?.vendorId, error });
    }
};

module.exports = {
    getCompanyMaster,
    createCompanyMaster,
    updateCompanyMaster,
    changeCompanyMasterStatus,
    deleteCompanyMaster
};
