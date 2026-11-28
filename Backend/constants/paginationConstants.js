// Every list endpoint is paginated (common.getAll). The client may ask for a
// smaller or bigger page, never more than MAX_PAGE_SIZE rows.
const PAGINATION = Object.freeze({
    DEFAULT_PAGE: 1,
    DEFAULT_PAGE_SIZE: 20,
    MAX_PAGE_SIZE: 100
});

module.exports = { PAGINATION };
