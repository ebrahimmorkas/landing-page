// Feature switches. Each one exists with the SAME name in WebsiteMaster
// (platform-wide) and CompanyMaster (per vendor). A feature is on for a
// vendor only when it is on in BOTH - see services/featureAccessService.js.
const FEATURE_FLAGS = Object.freeze({
    // Website visitors (role 'user') can register / log in on the vendor's site.
    LOGIN: 'isLoginFeatureOn',
    // The vendor can create roles and admin-panel users (Users module).
    ROLE_MASTER: 'isRoleMasterFeatureOn'
});

const FEATURE_FLAG_VALUES = Object.freeze(Object.values(FEATURE_FLAGS));

module.exports = {
    FEATURE_FLAGS,
    FEATURE_FLAG_VALUES
};
