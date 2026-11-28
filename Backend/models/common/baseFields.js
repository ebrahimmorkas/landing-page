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
//
// The *By fields are deliberately NOT indexed: nothing queries them, and an
// index on each of them in every collection (logs, sessions, OTPs...) cost
// disk, RAM and write speed for nothing. Add a compound index to the one
// model that needs it if a query ever filters by them.
const auditFields = {
    status: {
        type: String,
        enum: STATUS_VALUES,
        default: STATUS.ACTIVE,
        required: true
    },
    createdBy: {
        type: mongoose.Types.ObjectId
    },
    updatedBy: {
        type: mongoose.Types.ObjectId
    },
    deletedBy: {
        type: mongoose.Types.ObjectId
    },
    inActiveMarkedBy: {
        type: mongoose.Types.ObjectId,
        default: null
    },
    activeMarkedBy: {
        type: mongoose.Types.ObjectId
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
