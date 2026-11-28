const mongoose = require('mongoose');
const { auditFields } = require('./common/baseFields');
const { requestSnapshotFields, addLogRetentionIndex } = require('./common/requestSnapshotFields');

// Every exception the backend catches, written only by utils/logger.js:
//   - logException() -> severity ERROR: the request failed and the frontend
//     showed the Error page with this record's requestId as the reference.
//   - logWarning()   -> severity WARNING: something failed but the request
//     carried on (e.g. a Redis error with a DB fallback).
//   - process-level crashes (uncaughtException / unhandledRejection, see
//     server.js) -> severity ERROR with no request.
// Not exposed through any API - read directly from the database.
const errorLogSchema = new mongoose.Schema({
    ...requestSnapshotFields,

    severity: {
        type: String,
        enum: ['ERROR', 'WARNING'],
        default: 'ERROR',
        index: true
    },
    errorName: {
        type: String,
        default: null
    },
    errorMessage: {
        type: String,
        default: null
    },
    errorCode: {
        type: mongoose.Schema.Types.Mixed,
        default: null
    },
    stack: {
        type: String,
        default: null
    },

    ...auditFields
}, {
    timestamps: true
});

errorLogSchema.index({ vendorId: 1, createdAt: -1 });
errorLogSchema.index({ vendorId: 1, resolutionStatus: 1 });
// Deleted automatically after LOG_RETENTION_DAYS.
addLogRetentionIndex(errorLogSchema);

module.exports = mongoose.model('ErrorLog', errorLogSchema);
