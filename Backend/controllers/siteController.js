const siteService = require('../services/siteService');
const logger = require('../utils/logger');
const common = require('../utils/common');
const { getVendorConfig } = require('../middlewares/ensureVendorDataCached');

// The public website (no login). vendorId always from req.vendorId.

const getPublicSite = async (req, res) => {
    try {
        const result = await siteService.getPublicSite(req.vendorId, getVendorConfig(req));
        return common.sendResult(res, result, result.meta.site);
    } catch (error) {
        logger.logException('Exception in siteController.getPublicSite', { vendorId: req.vendorId, error });
    }
};

module.exports = {
    getPublicSite
};
