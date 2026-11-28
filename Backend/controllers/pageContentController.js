const pageContentService = require('../services/pageContentService');
const logger = require('../utils/logger');
const common = require('../utils/common');
const { getActorId } = require('../utils/audit');
const { getVendorConfig } = require('../middlewares/ensureVendorDataCached');

// Page Content module (admin panel): the vendor fills in the sections of the
// layout the platform owner set for them. vendorId always from req.vendorId.

const listContentNodes = async (req, res) => {
    try {
        const result = await pageContentService.listContentNodes(req.vendorId, getVendorConfig(req));
        return common.sendResult(res, result, result.meta.pageContent);
    } catch (error) {
        logger.logException('Exception in pageContentController.listContentNodes', { vendorId: req.vendorId, error });
    }
};

const getContent = async (req, res) => {
    try {
        const result = await pageContentService.getContent(req.vendorId, req.params.nodeId);
        return common.sendResult(res, result, result.meta.pageContent);
    } catch (error) {
        logger.logException('Exception in pageContentController.getContent', { vendorId: req.vendorId, error });
    }
};

const saveContent = async (req, res) => {
    try {
        const result = await pageContentService.saveContent(req.vendorId, req.params.nodeId, req.body, getActorId(req));
        return common.sendResult(res, result, result.meta.pageContent);
    } catch (error) {
        logger.logException('Exception in pageContentController.saveContent', { vendorId: req.vendorId, error });
    }
};

const deleteContent = async (req, res) => {
    try {
        const result = await pageContentService.deleteContent(req.vendorId, req.params.nodeId, getActorId(req));
        return common.sendResult(res, result);
    } catch (error) {
        logger.logException('Exception in pageContentController.deleteContent', { vendorId: req.vendorId, error });
    }
};

module.exports = {
    listContentNodes,
    getContent,
    saveContent,
    deleteContent
};
