const mongoose = require('mongoose');
const { auditFields } = require('./common/baseFields');
const { requestSnapshotFields, addLogRetentionIndex } = require('./common/requestSnapshotFields');

// Every request refused with 403, written only by utils/logger.js's
// logAccessDenied() (reached through common.sendAccessDenied / a service's
// returnResult(false, 403, ...)). The frontend shows the Access Denied page
// with this record's requestId as the reference.
//
// Useful for spotting a vendor hitting a feature they haven't paid for, or
// someone probing routes they shouldn't. Not exposed through any API.
const accessDeniedSchema = new mongoose.Schema({
    ...requestSnapshotFields,

    ...auditFields
}, {
    timestamps: true,
    collection: 'accessdenied'
});

accessDeniedSchema.index({ vendorId: 1, createdAt: -1 });
accessDeniedSchema.index({ 'user.userId': 1, createdAt: -1 });
// Deleted automatically after LOG_RETENTION_DAYS.
addLogRetentionIndex(accessDeniedSchema);

module.exports = mongoose.model('AccessDenied', accessDeniedSchema);
