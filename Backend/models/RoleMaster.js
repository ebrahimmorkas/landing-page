const mongoose = require('mongoose');
const { vendorIdField, auditFields } = require('./common/baseFields');
const { MODULE_CODES } = require('../constants/moduleConstants');
const { NOT_DELETED_STATUSES } = require('../constants/statusConstants');

// The CRUD rights a role grants on one module.
const modulePermissionSchema = new mongoose.Schema({
    module: {
        type: String,
        enum: MODULE_CODES,
        required: true
    },
    view: { type: Boolean, default: false },
    create: { type: Boolean, default: false },
    update: { type: Boolean, default: false },
    delete: { type: Boolean, default: false }
}, { _id: false });

// A role the vendor creates and names (e.g. "main-admin-all-access",
// "Only-view") and assigns to their admin-panel users. A module missing from
// `permissions` means no access to it at all.
const roleMasterSchema = new mongoose.Schema({
    ...vendorIdField,

    name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100
    },
    // Lowercased copy of name - role names are unique per vendor ignoring case.
    nameKey: {
        type: String,
        required: true,
        lowercase: true,
        trim: true
    },
    description: {
        type: String,
        trim: true,
        maxlength: 500,
        default: null
    },
    permissions: {
        type: [modulePermissionSchema],
        default: []
    },

    ...auditFields
}, {
    timestamps: true,
    collection: 'rolemasters'
});

roleMasterSchema.index(
    { vendorId: 1, nameKey: 1 },
    { unique: true, partialFilterExpression: { status: { $in: NOT_DELETED_STATUSES } } }
);

// The role list (newest first) and the role lookups.
roleMasterSchema.index({ vendorId: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('RoleMaster', roleMasterSchema);
