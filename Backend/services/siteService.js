const layoutMasterService = require('./layoutMasterService');
const pageContentService = require('./pageContentService');
const companySettingsService = require('./companySettingsService');
const common = require('../utils/common');

// Everything the public website needs to start, in ONE request (the website
// fetches it once): the layout, the company details and the content of every
// section. Banners and announcements are fetched by their own components
// (/api/banners/public, /api/announcements/public), only when the layout
// uses them.
//
// layout: null = no active layout yet -> the website shows "coming soon".
const getPublicSite = async (vendorId, vendorConfig) => {
    try {
        const layout = await layoutMasterService.fetchActiveLayout(vendorId);
        if (!layout) {
            return common.returnResult(true, 200, 'The website is not set up yet', { site: { layout: null } });
        }

        // CompanySettings were already loaded by ensureVendorDataCached.
        const pageContent = await pageContentService.getPublicContentForLayout(vendorId, layout);
        return common.returnResult(true, 200, 'Website fetched successfully', {
            site: {
                layout: layoutMasterService.toPublicLayout(layout),
                companySettings: companySettingsService.toPublicCompanySettings(vendorConfig.companySettings),
                pageContent
            }
        });
    } catch (error) {
        throw error;
    }
};

module.exports = {
    getPublicSite
};
