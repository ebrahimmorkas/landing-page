const User = require('../models/User');
const sessionService = require('./sessionService');
const userService = require('./userService');
const featureAccessService = require('./featureAccessService');
const permissionService = require('./permissionService');
const logger = require('../utils/logger');
const common = require('../utils/common');
const audit = require('../utils/audit');
const { hashPassword, comparePassword, burnPasswordCompare } = require('../utils/password');
const { USER_ROLES } = require('../constants/authConstants');
const { FEATURE_FLAGS } = require('../constants/featureConstants');
const { STATUS } = require('../constants/statusConstants');

const INVALID_CREDENTIALS = 'Invalid email/phone or password.';
const VISITOR_LOGIN_OFF = 'Login is not available on this website.';

// A session renewal also counts as "last login" (a visitor who stays logged
// in never sees the login form), but only writes once per interval.
const LAST_LOGIN_TOUCH_INTERVAL_MS = 60 * 60 * 1000;

// Website visitors may only register / log in when isLoginFeatureOn is on for
// the vendor. Vendor-side accounts (owner and admin users) always can.
const canRoleLogIn = (role, websiteMaster, companyMaster) => {
    try {
        if (role !== USER_ROLES.USER) return true;
        return featureAccessService.isFeatureOn(FEATURE_FLAGS.LOGIN, websiteMaster, companyMaster);
    } catch (error) {
        throw error;
    }
};

// What the frontend gets about the logged-in account - never the password
// hash or audit fields.
const toPublicUser = (user) => {
    try {
        return {
            _id: user._id,
            name: user.name,
            email: user.email,
            phone: user.phone || null,
            role: user.role,
            isOwner: user.role === USER_ROLES.VENDOR ? !!user.isOwner : undefined
        };
    } catch (error) {
        throw error;
    }
};

const recordLogin = async (user) => {
    try {
        await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } });
        await userService.clearAuthUserCache(user.vendorId, user._id);
    } catch (error) {
        throw error;
    }
};

// Conditional update, so a renewal inside the interval costs no write.
const recordSessionRenewal = async (user) => {
    try {
        const touchBefore = new Date(Date.now() - LAST_LOGIN_TOUCH_INTERVAL_MS);
        const outcome = await User.updateOne(
            { _id: user._id, $or: [{ lastLoginAt: null }, { lastLoginAt: { $lt: touchBefore } }] },
            { $set: { lastLoginAt: new Date() } }
        );
        if (outcome.modifiedCount > 0) await userService.clearAuthUserCache(user.vendorId, user._id);
    } catch (error) {
        throw error;
    }
};

// Best-effort: failing to record last login must never fail a login.
const safelyRecord = async (recordFn, user) => {
    try {
        await recordFn(user);
    } catch (error) {
        logger.logWarning('Could not record last login', { userId: user._id, error });
    }
};

// Website visitor sign-up. Logs the visitor in straight away.
const registerUser = async ({ name, email, phone, password }, vendorId, deviceMeta, { websiteMaster, companyMaster }) => {
    try {
        if (!canRoleLogIn(USER_ROLES.USER, websiteMaster, companyMaster)) {
            return common.returnResult(false, 403, VISITOR_LOGIN_OFF, { reason: 'LOGIN_FEATURE_OFF' });
        }

        const duplicate = await User.exists({
            vendorId,
            ...audit.notDeleted(),
            $or: [{ email }, ...(phone ? [{ phone }] : [])]
        });
        if (duplicate) {
            return common.returnResult(false, 409, 'An account with this email or phone number already exists.');
        }

        const user = await User.create({
            vendorId,
            role: USER_ROLES.USER,
            name,
            email,
            phone: phone || null,
            password: await hashPassword(password),
            lastLoginAt: new Date(),
            ...audit.createAudit(null)
        });

        const tokens = await sessionService.issueSession(user, deviceMeta);

        logger.logInfo(1, 0, 'User registered', { vendorId, userId: user._id });
        return common.returnResult(true, 201, 'Account created successfully', { user: toPublicUser(user), ...tokens });
    } catch (error) {
        // Two sign-ups for the same email at the same moment.
        if (common.isDuplicateKeyError(error)) {
            return common.returnResult(false, 409, 'An account with this email or phone number already exists.');
        }
        throw error;
    }
};

// One login for everyone on the vendor's website (owner, admin users and
// visitors). `identifier` is an email or a phone number.
const login = async ({ identifier, password }, vendorId, deviceMeta, { websiteMaster, companyMaster }) => {
    try {
        const lookup = identifier.includes('@') ? { email: identifier.toLowerCase() } : { phone: identifier };
        const user = await User.findOne({ vendorId, ...lookup, ...audit.notDeleted() }).select('+password').lean();

        if (!user) {
            await burnPasswordCompare(password);
            return common.returnResult(false, 401, INVALID_CREDENTIALS);
        }

        if (!(await comparePassword(password, user.password))) {
            return common.returnResult(false, 401, INVALID_CREDENTIALS);
        }

        // Only reached with the right password, so these don't leak whether
        // an account exists.
        if (user.status !== STATUS.ACTIVE) {
            return common.returnResult(false, 403, 'Your account has been deactivated. Please contact the website owner.', {
                reason: 'ACCOUNT_INACTIVE', userId: user._id
            });
        }
        if (!canRoleLogIn(user.role, websiteMaster, companyMaster)) {
            return common.returnResult(false, 403, VISITOR_LOGIN_OFF, { reason: 'LOGIN_FEATURE_OFF', userId: user._id });
        }

        await safelyRecord(recordLogin, user);
        const tokens = await sessionService.issueSession(user, deviceMeta);

        logger.logInfo(1, 0, 'User logged in', { vendorId, userId: user._id, role: user.role });
        return common.returnResult(true, 200, 'Logged in successfully', { user: toPublicUser(user), ...tokens });
    } catch (error) {
        throw error;
    }
};

const refresh = async (incomingRefreshToken, vendorId, deviceMeta, { websiteMaster, companyMaster }) => {
    try {
        const result = await sessionService.refreshSession(
            incomingRefreshToken,
            vendorId,
            deviceMeta,
            (user) => canRoleLogIn(user.role, websiteMaster, companyMaster)
        );
        if (!result.isSuccess) return result;

        const { user, accessToken, refreshToken } = result.meta;
        await safelyRecord(recordSessionRenewal, user);

        return common.returnResult(true, 200, 'Session renewed', { user: toPublicUser(user), accessToken, refreshToken });
    } catch (error) {
        throw error;
    }
};

const logout = async (incomingRefreshToken) => {
    try {
        await sessionService.revokeSessionByToken(incomingRefreshToken);
        return common.returnResult(true, 200, 'Logged out successfully');
    } catch (error) {
        throw error;
    }
};

const logoutAllDevices = async (userId) => {
    try {
        const count = await sessionService.revokeAllSessions(userId);
        logger.logInfo(1, 0, 'Logged out from all devices', { userId, sessions: count });
        return common.returnResult(true, 200, 'Logged out from all devices');
    } catch (error) {
        throw error;
    }
};

// The logged-in account + what it may do (for the admin panel menu).
// `user` is req.user - authenticate has just loaded it, so it isn't read again.
// permissions only lists modules provided to the vendor (feature ON in both
// WebsiteMaster and CompanyMaster), so the menu never shows a switched-off module.
const getCurrentUser = async (user, { websiteMaster, companyMaster }) => {
    try {
        const isStaff = user.role === USER_ROLES.VENDOR && !user.isOwner && !!user.roleId;
        // Both cached; the role is the same one getEffectivePermissions reads.
        const [permissions, role] = await Promise.all([
            permissionService.getEffectivePermissions(user, websiteMaster, companyMaster),
            isStaff ? permissionService.fetchRole(user.vendorId, user.roleId) : null
        ]);

        return common.returnResult(true, 200, 'Current user fetched successfully', {
            user: { ...toPublicUser(user), roleName: role?.name || null, lastLoginAt: user.lastLoginAt },
            permissions
        });
    } catch (error) {
        throw error;
    }
};

module.exports = {
    registerUser,
    login,
    refresh,
    logout,
    logoutAllDevices,
    getCurrentUser
};
