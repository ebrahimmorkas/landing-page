// Hard caps for the Announcements module, whatever WebsiteMaster allows.
// The real per-platform limits are WebsiteMaster.numberOfCharsAllowedInTitle /
// numberOfCharsAllowedInContent (counted as the visitor sees the text); these
// only stop oversized requests before any work is done.
const ANNOUNCEMENT_LIMITS = Object.freeze({
    // Stored string length (UTF-16 units; an emoji can take up to ~11).
    TITLE_MAX_STORED_LENGTH: 4000,
    // Stored HTML length, tags included.
    CONTENT_MAX_STORED_LENGTH: 100000,
    // Highest precedence number a request may send (it is clamped to 1..N anyway).
    MAX_PRECEDENCE: 100000,
    // Most results of the "pick another announcement" search.
    LOOKUP_MAX_RESULTS: 20,
    // Search text length.
    SEARCH_MAX_LENGTH: 100
});

// The website shows at most this many announcements at once.
const PUBLIC_ANNOUNCEMENTS_MAX = 50;

module.exports = {
    ANNOUNCEMENT_LIMITS,
    PUBLIC_ANNOUNCEMENTS_MAX
};
