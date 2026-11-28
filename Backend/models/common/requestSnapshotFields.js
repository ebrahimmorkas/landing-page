const mongoose = require('mongoose');

// Who made the request and what it was - shared by ErrorLog and AccessDenied.
// Filled in by utils/logger.js from the request context (body/params/query
// are redacted there before they get here).
const requestSnapshotFields = {
    // Optional on purpose: process-level crashes and
    // background jobs have no vendor, and they must still be recorded.
    vendorId: {
        type: mongoose.Types.ObjectId,
        default: null,
        index: true
    },
    message: {
        type: String,
        required: true,
        trim: true
    },
    environment: {
        type: String,
        default: 'development'
    },
    server: {
        hostname: { type: String, default: null },
        pid: { type: Number, default: null }
    },
    // Matches the X-Request-Id response header and the reference shown on the
    // frontend's Error / Access Denied page.
    requestId: {
        type: String,
        default: null,
        index: true
    },
    request: {
        method: { type: String, default: null },
        url: { type: String, default: null },
        // The matched route pattern, e.g. /api/roles/:roleId
        routePath: { type: String, default: null },
        hostname: { type: String, default: null },
        ip: { type: String, default: null },
        userAgent: { type: String, default: null },
        // Cookie / Authorization values are redacted.
        headers: { type: mongoose.Schema.Types.Mixed, default: null },
        params: { type: mongoose.Schema.Types.Mixed, default: null },
        query: { type: mongoose.Schema.Types.Mixed, default: null },
        body: { type: mongoose.Schema.Types.Mixed, default: null }
    },
    user: {
        userId: { type: mongoose.Types.ObjectId, default: null },
        role: { type: String, default: null },
        isOwner: { type: Boolean, default: null },
        roleId: { type: mongoose.Types.ObjectId, default: null }
    },
    // Milliseconds from the start of the request to this record.
    elapsedMs: {
        type: Number,
        default: null
    },
    // Whatever extra fields the call site passed, e.g. { vendorId, reason }.
    additionalData: {
        type: mongoose.Schema.Types.Mixed,
        default: null
    },
    // Edited by the developer while triaging, directly in the database.
    resolutionStatus: {
        type: String,
        enum: ['NEW', 'ACKNOWLEDGED', 'RESOLVED', 'IGNORED'],
        default: 'NEW',
        required: true,
        index: true
    },
    resolutionNotes: {
        type: String,
        default: null
    }
};

// ErrorLog and AccessDenied records are deleted by MongoDB (TTL index) this
// many days after they were created, so the collections can't grow forever.
// LOG_RETENTION_DAYS in .env (default 90). After changing it, run
// `npm run sync-indexes` - MongoDB keeps the old TTL until the index is rebuilt.
const DEFAULT_LOG_RETENTION_DAYS = 90;

const getLogRetentionSeconds = () => {
    try {
        const days = Number.parseInt(process.env.LOG_RETENTION_DAYS, 10);
        return (Number.isInteger(days) && days > 0 ? days : DEFAULT_LOG_RETENTION_DAYS) * 24 * 60 * 60;
    } catch (error) {
        throw error;
    }
};

const addLogRetentionIndex = (schema) => {
    try {
        schema.index({ createdAt: 1 }, { expireAfterSeconds: getLogRetentionSeconds() });
    } catch (error) {
        throw error;
    }
};

module.exports = { requestSnapshotFields, addLogRetentionIndex };
