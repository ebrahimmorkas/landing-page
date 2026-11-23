const mongoose = require('mongoose');
const { vendorIdField, auditFields } = require('./common/baseFields');

// One login session. Only the SHA-256 hash of the refresh token is stored, so
// a database leak alone can't be used to take over sessions. Rotated on every
// refresh - see services/authService.js refreshSession().
const refreshTokenSchema = new mongoose.Schema({
    ...vendorIdField,

    userId: {
        type: mongoose.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    tokenHash: {
        type: String,
        required: true,
        index: true
    },
    // The hash this session just rotated away from, accepted for a short
    // grace window - covers two tabs refreshing at once, or a refresh whose
    // response never reached the browser (reload / network drop).
    previousTokenHash: {
        type: String,
        default: null,
        index: true
    },
    previousTokenExpiresAt: {
        type: Date,
        default: null
    },
    rotatedAt: {
        type: Date,
        default: null
    },
    userAgent: {
        type: String,
        default: null
    },
    ip: {
        type: String,
        default: null
    },
    lastUsedAt: {
        type: Date,
        default: Date.now
    },
    // TTL index - MongoDB deletes the session once it expires, no cron needed.
    expiresAt: {
        type: Date,
        required: true,
        index: { expires: 0 }
    },

    ...auditFields
}, {
    timestamps: true
});

module.exports = mongoose.model('RefreshToken', refreshTokenSchema);
