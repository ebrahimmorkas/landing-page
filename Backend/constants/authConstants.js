// The two primary roles on User.role.
//   vendor - admin-panel side: the owner (isOwner: true, full access) and the
//            accounts the owner creates in the Users module (access decided
//            by their Role Master role).
//   user   - a visitor of the vendor's website.
const USER_ROLES = Object.freeze({
    VENDOR: 'vendor',
    USER: 'user'
});

const USER_ROLE_VALUES = Object.freeze(Object.values(USER_ROLES));

const COOKIE_NAMES = Object.freeze({
    ACCESS_TOKEN: 'accessToken',
    REFRESH_TOKEN: 'refreshToken'
});

// Forgot password
const PASSWORD_RESET_OTP_LENGTH = 6;
const PASSWORD_RESET_OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const PASSWORD_RESET_OTP_MAX_ATTEMPTS = 5;
const PASSWORD_RESET_OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 1 minute

const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 72; // bcrypt only uses the first 72 bytes

module.exports = {
    USER_ROLES,
    USER_ROLE_VALUES,
    COOKIE_NAMES,
    PASSWORD_RESET_OTP_LENGTH,
    PASSWORD_RESET_OTP_TTL_MS,
    PASSWORD_RESET_OTP_MAX_ATTEMPTS,
    PASSWORD_RESET_OTP_RESEND_COOLDOWN_MS,
    PASSWORD_MIN_LENGTH,
    PASSWORD_MAX_LENGTH
};
