const mongoose = require('mongoose');
const { vendorIdField, auditFields } = require('./common/baseFields');

// A forgot-password OTP. Only its SHA-256 hash is stored. One live OTP per
// user - requesting a new one replaces it. See services/passwordResetService.js.
const passwordResetOtpSchema = new mongoose.Schema({
    ...vendorIdField,

    userId: {
        type: mongoose.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    otpHash: {
        type: String,
        required: true
    },
    attempts: {
        type: Number,
        default: 0
    },
    // TTL index - MongoDB deletes the OTP once it expires.
    expiresAt: {
        type: Date,
        required: true,
        index: { expires: 0 }
    },

    ...auditFields
}, {
    timestamps: true
});

module.exports = mongoose.model('PasswordResetOtp', passwordResetOtpSchema);
