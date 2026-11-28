const LayoutMaster = require('../models/LayoutMaster');
const redisService = require('./redisService');
const redisKeys = require('../utils/redisKeys');
const audit = require('../utils/audit');
const { STATUS } = require('../constants/statusConstants');

const CACHE_TTL_SECONDS = 3600;
// What the website and the Page Content module use. Audit fields stay out.
const LAYOUT_FIELDS = 'status schemaVersion theme shell pages navigation';

// LayoutMaster is set by the platform owner with `npm run apply-layout`
// (there are no routes that write it), so this service only reads it.
// apply-layout clears the cache after saving; a layout changed directly in
// MongoDB shows after the cache expires or `npm run clear-cache -- --vendor <id>`.

// The vendor's non-deleted layout from the DB (no cache). null when none.
const findLayout = async (vendorId) => {
    try {
        return await LayoutMaster.findOne({ vendorId, ...audit.notDeleted() }).select(LAYOUT_FIELDS).lean();
    } catch (error) {
        throw error;
    }
};

// Cached read. Active or inactive - use fetchActiveLayout for the website.
const fetchLayoutByVendorId = async (vendorId) => {
    try {
        return await redisService.getOrSet(redisKeys.layoutMaster(vendorId), () => findLayout(vendorId), CACHE_TTL_SECONDS);
    } catch (error) {
        throw error;
    }
};

// The layout the website shows, or null (no layout / switched off) - the
// website then shows its "coming soon" page.
const fetchActiveLayout = async (vendorId) => {
    try {
        const layout = await fetchLayoutByVendorId(vendorId);
        return layout && layout.status === STATUS.ACTIVE ? layout : null;
    } catch (error) {
        throw error;
    }
};

// The parts of a layout the website needs.
const toPublicLayout = (layout) => {
    try {
        const { theme, shell, pages, navigation } = layout;
        return { theme, shell, pages, navigation };
    } catch (error) {
        throw error;
    }
};

module.exports = {
    fetchLayoutByVendorId,
    fetchActiveLayout,
    toPublicLayout
};
