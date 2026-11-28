const mongoose = require('mongoose');
const { vendorIdField, auditFields } = require('./common/baseFields');
const { NOT_DELETED_STATUSES } = require('../constants/statusConstants');
const { CONTENT_COMPONENT_KEYS } = require('../constants/layoutConstants');

const NOT_DELETED = { status: { $in: NOT_DELETED_STATUSES } };

// The vendor's content for one component of their layout (Page Content
// module): e.g. the heading and buttons of the node 'hero1'. One non-deleted
// document per layout node. The fields of `data` depend on the component
// (validated by middlewares/validations/pageContentValidations.js):
//   Hero    - heading, subheading, image, buttons [{ label, href, newTab }]
//   Card    - title, description, image, button { label, href, newTab } | null
//   Sidebar - text
// Content of a node that is no longer in the layout is kept (not shown).
const pageContentSchema = new mongoose.Schema({
    ...vendorIdField,

    // The layout node this content belongs to (LayoutMaster node id).
    nodeId: {
        type: String,
        required: true,
        trim: true,
        maxlength: 50
    },
    // The node's component when the content was saved.
    component: {
        type: String,
        required: true,
        enum: CONTENT_COMPONENT_KEYS
    },
    data: {
        type: mongoose.Schema.Types.Mixed,
        required: true
    },
    // Every image id inside `data` (MediaAsset, module pageContentImage),
    // kept here so "is this image in use?" is one indexed query.
    mediaIds: {
        type: [mongoose.Types.ObjectId],
        default: []
    },

    ...auditFields
}, {
    timestamps: true,
    minimize: false
});

// One non-deleted content document per node.
pageContentSchema.index({ vendorId: 1, nodeId: 1 }, { unique: true, partialFilterExpression: NOT_DELETED });
// "Is this image used by a content block?"
pageContentSchema.index({ vendorId: 1, mediaIds: 1 }, { partialFilterExpression: NOT_DELETED });

module.exports = mongoose.model('PageContent', pageContentSchema);
