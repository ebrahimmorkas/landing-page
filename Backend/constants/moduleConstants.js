const { FEATURE_FLAGS } = require('./featureConstants');

// Admin-panel modules a Role Master role can grant access to. A module is
// "provided" to a vendor when its featureFlag is on in both WebsiteMaster and
// CompanyMaster (null = always provided). Add each new module here as it is built.
const MODULES = Object.freeze({
    COMPANY_SETTINGS: {
        code: 'COMPANY_SETTINGS',
        label: 'Company Settings',
        featureFlag: null
    },
    ROLE_MASTER: {
        code: 'ROLE_MASTER',
        label: 'Role Master',
        featureFlag: FEATURE_FLAGS.ROLE_MASTER
    },
    // Admin-panel users the vendor creates and assigns roles to. Only useful
    // together with roles, so it shares Role Master's switch.
    USERS: {
        code: 'USERS',
        label: 'Users',
        featureFlag: FEATURE_FLAGS.ROLE_MASTER
    },
    ANNOUNCEMENTS: {
        code: 'ANNOUNCEMENTS',
        label: 'Announcements',
        featureFlag: FEATURE_FLAGS.ANNOUNCEMENT
    },
    BANNERS: {
        code: 'BANNERS',
        label: 'Banners',
        featureFlag: FEATURE_FLAGS.BANNER
    },
    // The vendor fills in the content of the components the platform owner
    // placed in their layout (Hero, Card, Sidebar...). Always provided: the
    // layout decides which components exist.
    PAGE_CONTENT: {
        code: 'PAGE_CONTENT',
        label: 'Page Content',
        featureFlag: null
    }
});

const MODULE_CODES = Object.freeze(Object.keys(MODULES));

// The CRUD rights a role grants per module.
const ACTIONS = Object.freeze({
    VIEW: 'view',
    CREATE: 'create',
    UPDATE: 'update',
    DELETE: 'delete'
});

const ACTION_VALUES = Object.freeze(Object.values(ACTIONS));

module.exports = {
    MODULES,
    MODULE_CODES,
    ACTIONS,
    ACTION_VALUES
};
