const mongoose = require('mongoose');
const { STATUS, STATUS_VALUES } = require('../../constants/statusConstants');

// Spread into every vendor-owned schema.
const vendorIdField = {
    vendorId: {
        type: mongoose.Types.ObjectId,
        required: true,
        index: true
    }
};

// Status + audit trail, spread into EVERY schema (including WebsiteMaster,
// which is global and so has no vendorId). Written only through
// utils/audit.js so the fields stay consistent.
const auditFields = {
    status: {
        type: String,
        enum: STATUS_VALUES,
        default: STATUS.ACTIVE,
        required: true
    },
    createdBy: {
        type: mongoose.Types.ObjectId,
        index: true
    },
    updatedBy: {
        type: mongoose.Types.ObjectId,
        index: true
    },
    deletedBy: {
        type: mongoose.Types.ObjectId,
        index: true
    },
    inActiveMarkedBy: {
        type: mongoose.Types.ObjectId,
        default: null,
        index: true
    },
    activeMarkedBy: {
        type: mongoose.Types.ObjectId,
        index: true
    },
    activeMarkedDate: {
        type: Date,
        default: null
    },
    inActiveMarkedDate: {
        type: Date,
        default: null
    },
    deletedDate: {
        type: Date,
        default: null
    }
};

module.exports = {
    vendorIdField,
    auditFields
};
