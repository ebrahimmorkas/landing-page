const websiteMasterService = require('../services/websiteMasterService');
const logger = require('../utils/logger');
const common = require('../utils/common');
const { getActorId } = require('../utils/audit');

const getWebsiteMaster = async (req, res) => {
    try {
        const result = await websiteMasterService.getWebsiteMaster();
        return common.sendResult(res, result, result.meta.websiteMaster);
    } catch (error) {
        logger.logException('Exception in websiteMasterController.getWebsiteMaster', { error });
    }
};

const createWebsiteMaster = async (req, res) => {
    try {
        const result = await websiteMasterService.createWebsiteMaster(req.body, getActorId(req));
        return common.sendResult(res, result, result.meta.websiteMaster);
    } catch (error) {
        logger.logException('Exception in websiteMasterController.createWebsiteMaster', { error });
    }
};

const updateWebsiteMaster = async (req, res) => {
    try {
        const result = await websiteMasterService.updateWebsiteMaster(req.body, getActorId(req));
        return common.sendResult(res, result, result.meta.websiteMaster);
    } catch (error) {
        logger.logException('Exception in websiteMasterController.updateWebsiteMaster', { error });
    }
};

module.exports = {
    getWebsiteMaster,
    createWebsiteMaster,
    updateWebsiteMaster
};
