const mongoose = require('mongoose');
const { vendorIdField, auditFields } = require('./common/baseFields');
const { NOT_DELETED_STATUSES } = require('../constants/statusConstants');
const { LAYOUT_SCHEMA_VERSION, LAYOUT_LIMITS } = require('../constants/layoutConstants');

// How the vendor's website looks: theme, the shell shown on every page, the
// pages and the link menus. Set by the platform owner only - written by
// `npm run apply-layout` (scripts/applyLayout.js), which validates the whole
// layout first (utils/layoutValidator.js). No routes write it.
// One non-deleted document per vendor (unique index below).
//
// The trees (shell, pages[].tree) are nested rows / columns / components of
// any depth, so they are stored as Mixed; their rules are in
// utils/layoutValidator.js and docs/DATA_DICTIONARY.md.

const linkSchema = new mongoose.Schema({
    label: { type: String, required: true, trim: true, maxlength: LAYOUT_LIMITS.LINK_LABEL_MAX },
    // '/about', '/about#team', '#team', 'https://...', 'mailto:...', 'tel:...'
    href: { type: String, required: true, trim: true, maxlength: LAYOUT_LIMITS.LINK_HREF_MAX },
    newTab: { type: Boolean, default: false }
}, { _id: false });

const pageSchema = new mongoose.Schema({
    // Name used by layout files (e.g. 'about') - unique within the layout.
    key: { type: String, required: true, trim: true },
    // URL of the page: '/', '/about'. Unique within the layout.
    path: { type: String, required: true, trim: true },
    // Browser tab / search result title and description.
    title: { type: String, required: true, trim: true, maxlength: LAYOUT_LIMITS.PAGE_TITLE_MAX },
    description: { type: String, trim: true, maxlength: LAYOUT_LIMITS.PAGE_DESCRIPTION_MAX, default: '' },
    // Shell node ids not shown on this page (e.g. the sidebar on /contact).
    hideShell: { type: [String], default: [] },
    // The page's own tree, shown where the shell has its outlet node.
    tree: { type: mongoose.Schema.Types.Mixed, required: true }
}, { _id: false });

const layoutMasterSchema = new mongoose.Schema({
    ...vendorIdField,

    // Version of this structure (constants/layoutConstants.js).
    schemaVersion: {
        type: Number,
        required: true,
        default: LAYOUT_SCHEMA_VERSION
    },
    // The template the layout file extended (Backend/layouts/templates/),
    // for reference only. null = written from scratch.
    template: {
        type: String,
        trim: true,
        maxlength: LAYOUT_LIMITS.TEMPLATE_NAME_MAX,
        default: null
    },
    theme: {
        // Token name -> hex colour: every THEME_COLOR_TOKENS entry plus the
        // vendor's extra named colours (e.g. accent1).
        colors: { type: mongoose.Schema.Types.Mixed, required: true },
        fonts: {
            heading: { type: String, required: true },
            body: { type: String, required: true }
        },
        // The website's animations (animationConstants.js): defaults for
        // components without their own, and the page change.
        animation: {
            entrance: { type: String, required: true },
            hover: { type: String, required: true },
            speed: { type: String, required: true },
            pageTransition: { type: String, required: true }
        }
    },
    // Shown on every page (Navbar, Footer...). Contains exactly one outlet node.
    shell: {
        type: mongoose.Schema.Types.Mixed,
        required: true
    },
    // In menu order of the file; the first page with path '/' is the home page.
    pages: {
        type: [pageSchema],
        default: []
    },
    // Link menus, set by the platform owner.
    navigation: {
        navbar: { type: [linkSchema], default: [] },
        sidebar: { type: [linkSchema], default: [] },
        footer: { type: [linkSchema], default: [] }
    },

    ...auditFields
}, {
    timestamps: true,
    // Empty objects (e.g. a node without colours) are kept as written.
    minimize: false
});

// One non-deleted layout per vendor.
layoutMasterSchema.index(
    { vendorId: 1 },
    {
        unique: true,
        name: 'vendorId_1_layout_unique',
        partialFilterExpression: { status: { $in: NOT_DELETED_STATUSES } }
    }
);

module.exports = mongoose.model('LayoutMaster', layoutMasterSchema);
