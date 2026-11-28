const { MEDIA_TYPES, IMAGE_MODULES, VIDEO_MODULES } = require('./mediaConstants');

// Hard caps for the Banners module, whatever WebsiteMaster allows. The real
// title limit is WebsiteMaster.numberOfCharsAllowedInBannerTitle (counted as
// the visitor sees it); these only stop oversized requests early.
const BANNER_LIMITS = Object.freeze({
    // Stored string length (UTF-16 units; an emoji can take up to ~11).
    TITLE_MAX_STORED_LENGTH: 4000,
    // Highest precedence number a request may send (it is clamped to 1..N anyway).
    MAX_PRECEDENCE: 100000,
    // Most results of the "pick another banner" search.
    LOOKUP_MAX_RESULTS: 20,
    // Search text length.
    SEARCH_MAX_LENGTH: 100
});

// A banner shows one image or one video. Each kind is stored in its own
// media module (constants/mediaConstants.js).
const BANNER_MEDIA_TYPES = Object.freeze({
    IMAGE: MEDIA_TYPES.IMAGE,
    VIDEO: MEDIA_TYPES.VIDEO
});
const BANNER_MEDIA_TYPE_VALUES = Object.freeze(Object.values(BANNER_MEDIA_TYPES));

const BANNER_MEDIA_MODULES = Object.freeze({
    [BANNER_MEDIA_TYPES.IMAGE]: IMAGE_MODULES.bannerImage.key,
    [BANNER_MEDIA_TYPES.VIDEO]: VIDEO_MODULES.bannerVideo.key
});

// The website shows at most this many banners at once.
const PUBLIC_BANNERS_MAX = 20;

// A banner upload that no banner uses (e.g. the browser was closed between
// the upload and saving the banner) is removed after this long.
const UNUSED_BANNER_MEDIA_AFTER_MS = 60 * 60 * 1000;
// Most unused uploads removed in one clean-up pass.
const UNUSED_BANNER_MEDIA_BATCH = 10;

module.exports = {
    BANNER_LIMITS,
    BANNER_MEDIA_TYPES,
    BANNER_MEDIA_TYPE_VALUES,
    BANNER_MEDIA_MODULES,
    PUBLIC_BANNERS_MAX,
    UNUSED_BANNER_MEDIA_AFTER_MS,
    UNUSED_BANNER_MEDIA_BATCH
};
