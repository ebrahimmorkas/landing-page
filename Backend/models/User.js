const mongoose = require('mongoose');
const { vendorIdField, auditFields } = require('./common/baseFields');
const { USER_ROLES, USER_ROLE_VALUES } = require('../constants/authConstants');
const { NOT_DELETED_STATUSES } = require('../constants/statusConstants');

// Every account on a vendor's website, scoped by vendorId (the same email can
// exist on two different vendors' websites).
//
//   role 'vendor' + isOwner: true  -> the vendor's owner. Created directly in
//                                     the database (scripts/createVendorOwner.js).
//                                     Full access to every module provided to
//                                     the vendor.
//   role 'vendor' + isOwner: false -> an admin-panel user the owner created in
//                                     the Users module. roleId (Role Master)
//                                     decides which modules / actions they get.
//   role 'user'                    -> a website visitor who registered.
const userSchema = new mongoose.Schema({
    ...vendorIdField,

    role: {
        type: String,
        enum: USER_ROLE_VALUES,
        default: USER_ROLES.USER,
        required: true,
        index: true
    },
    isOwner: {
        type: Boolean,
        default: false
    },
    roleId: {
        type: mongoose.Types.ObjectId,
        ref: 'RoleMaster',
        default: null,
        index: true
    },

    name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100
    },
    email: {
        type: String,
        required: true,
        trim: true,
        lowercase: true,
        maxlength: 254
    },
    phone: {
        type: String,
        trim: true,
        default: null
    },
    // bcrypt hash. Never returned by queries unless asked for with
    // .select('+password').
    password: {
        type: String,
        required: true,
        select: false
    },
    // Sessions issued before this are rejected by authenticate.
    passwordChangedAt: {
        type: Date,
        default: null
    },
    lastLoginAt: {
        type: Date,
        default: null
    },

    ...auditFields
}, {
    timestamps: true
});

// Email / phone are unique per vendor among non-deleted accounts (a deleted
// account's email can register again).
const NOT_DELETED = { status: { $in: NOT_DELETED_STATUSES } };
userSchema.index({ vendorId: 1, email: 1 }, { unique: true, partialFilterExpression: NOT_DELETED });
userSchema.index(
    { vendorId: 1, phone: 1 },
    { unique: true, partialFilterExpression: { ...NOT_DELETED, phone: { $type: 'string' } } }
);
userSchema.index({ vendorId: 1, role: 1, createdAt: -1 });

module.exports = mongoose.model('User', userSchema);
