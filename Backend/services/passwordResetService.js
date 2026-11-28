const crypto = require('crypto');
const User = require('../models/User');
const PasswordResetOtp = require('../models/PasswordResetOtp');
const sessionService = require('./sessionService');
const userService = require('./userService');
const featureAccessService = require('./featureAccessService');
const notificationService = require('./notificationService');
const logger = require('../utils/logger');
const common = require('../utils/common');
const audit = require('../utils/audit');
const { hashToken } = require('../utils/token');
const { hashPassword } = require('../utils/password');
const { FEATURE_FLAGS } = require('../constants/featureConstants');
const { STATUS } = require('../constants/statusConstants');
const {
    USER_ROLES,
    PASSWORD_RESET_OTP_LENGTH,
    PASSWORD_RESET_OTP_TTL_MS,
    PASSWORD_RESET_OTP_MAX_ATTEMPTS,
    PASSWORD_RESET_OTP_RESEND_COOLDOWN_MS
} = require('../constants/authConstants');

// Same answer whether or not the email exists - no account enumeration.
const OTP_SENT_MESSAGE = 'If an account exists for this email, a reset code has been sent to it.';
const INVALID_OTP_MESSAGE = 'The code is invalid or has expired. Please request a new one.';

const generateOtp = () => {
    try {
        const max = 10 ** PASSWORD_RESET_OTP_LENGTH;
        return String(crypto.randomInt(0, max)).padStart(PASSWORD_RESET_OTP_LENGTH, '0');
    } catch (error) {
        throw error;
    }
};

// An active account that is allowed to log in on this website.
const findResettableUser = async (email, vendorId, { websiteMaster, companyMaster }) => {
    try {
        const user = await User.findOne({ vendorId, email, status: STATUS.ACTIVE }).lean();
        if (!user) return null;
        if (user.role === USER_ROLES.USER && !featureAccessService.isFeatureOn(FEATURE_FLAGS.LOGIN, websiteMaster, companyMaster)) {
            return null;
        }
        return user;
    } catch (error) {
        throw error;
    }
};

const requestOtp = async ({ email }, vendorId, vendorConfig) => {
    try {
        const user = await findResettableUser(email, vendorId, vendorConfig);
        if (!user) {
            return common.returnResult(true, 200, OTP_SENT_MESSAGE);
        }

        // Resend cooldown - silently keeps the code already sent.
        const existing = await PasswordResetOtp.findOne({ userId: user._id, vendorId }).lean();
        if (existing && Date.now() - new Date(existing.createdAt).getTime() < PASSWORD_RESET_OTP_RESEND_COOLDOWN_MS) {
            return common.returnResult(true, 200, OTP_SENT_MESSAGE);
        }

        const otp = generateOtp();
        await PasswordResetOtp.deleteMany({ userId: user._id, vendorId });
        await PasswordResetOtp.create({
            vendorId,
            userId: user._id,
            otpHash: hashToken(otp),
            expiresAt: new Date(Date.now() + PASSWORD_RESET_OTP_TTL_MS),
            ...audit.createAudit(user._id)
        });

        await notificationService.sendPasswordResetOtp(user, otp, PASSWORD_RESET_OTP_TTL_MS / 60000);

        logger.logInfo(1, 0, 'Password reset OTP issued', { vendorId, userId: user._id });
        return common.returnResult(true, 200, OTP_SENT_MESSAGE);
    } catch (error) {
        throw error;
    }
};

const resetPassword = async ({ email, otp, newPassword }, vendorId, vendorConfig) => {
    try {
        const user = await findResettableUser(email, vendorId, vendorConfig);
        if (!user) {
            return common.returnResult(false, 400, INVALID_OTP_MESSAGE);
        }

        const record = await PasswordResetOtp.findOne({ userId: user._id, vendorId, expiresAt: { $gt: new Date() } });
        if (!record) {
            return common.returnResult(false, 400, INVALID_OTP_MESSAGE);
        }

        if (record.otpHash !== hashToken(otp)) {
            record.attempts += 1;
            // Too many wrong guesses - the code is burnt.
            if (record.attempts >= PASSWORD_RESET_OTP_MAX_ATTEMPTS) {
                await PasswordResetOtp.deleteOne({ _id: record._id });
                logger.logInfo(0, 1, 'Password reset OTP locked after too many attempts', { vendorId, userId: user._id });
            } else {
                await record.save();
            }
            return common.returnResult(false, 400, INVALID_OTP_MESSAGE);
        }

        await User.updateOne(
            { _id: user._id },
            { $set: { password: await hashPassword(newPassword), passwordChangedAt: new Date(), ...audit.updateAudit(user._id) } }
        );
        // Every existing login (possibly the attacker's) ends now.
        await Promise.all([
            PasswordResetOtp.deleteOne({ _id: record._id }),
            sessionService.revokeAllSessions(user._id),
            userService.clearAuthUserCache(vendorId, user._id)
        ]);

        logger.logInfo(1, 0, 'Password reset', { vendorId, userId: user._id });
        return common.returnResult(true, 200, 'Your password has been reset. Please log in with your new password.');
    } catch (error) {
        throw error;
    }
};

module.exports = {
    requestOtp,
    resetPassword
};
