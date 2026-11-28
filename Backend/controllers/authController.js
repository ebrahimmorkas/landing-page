const authService = require('../services/authService');
const passwordResetService = require('../services/passwordResetService');
const logger = require('../utils/logger');
const common = require('../utils/common');
const { setAuthCookies, clearAuthCookies } = require('../utils/cookieOptions');
const { getVendorConfig } = require('../middlewares/ensureVendorDataCached');
const { COOKIE_NAMES } = require('../constants/authConstants');

// Stored on the session, so the user can later see "logged in on Chrome, IP x".
const getDeviceMeta = (req) => {
    try {
        return {
            userAgent: req.headers['user-agent'] || null,
            ip: req.ip || null
        };
    } catch (error) {
        throw error;
    }
};

// Login / register / refresh: tokens go into HttpOnly cookies only - the
// response body carries just the user.
const sendWithSession = (res, result) => {
    try {
        if (!result.isSuccess) {
            return common.sendResult(res, result);
        }
        const { user, accessToken, refreshToken } = result.meta;
        setAuthCookies(res, { accessToken, refreshToken });
        return common.sendSuccess(res, result.statusCode, result.message, { user });
    } catch (error) {
        throw error;
    }
};

const register = async (req, res) => {
    try {
        const vendorId = req.vendorId;
        const result = await authService.registerUser(req.body, vendorId, getDeviceMeta(req), getVendorConfig(req));
        return sendWithSession(res, result);
    } catch (error) {
        logger.logException('Exception in authController.register', { vendorId: req.vendorId, email: req.body?.email, error });
    }
};

const login = async (req, res) => {
    try {
        const vendorId = req.vendorId;
        const result = await authService.login(req.body, vendorId, getDeviceMeta(req), getVendorConfig(req));
        return sendWithSession(res, result);
    } catch (error) {
        logger.logException('Exception in authController.login', { vendorId: req.vendorId, identifier: req.body?.identifier, error });
    }
};

const refreshToken = async (req, res) => {
    try {
        const vendorId = req.vendorId;
        const result = await authService.refresh(
            req.cookies?.[COOKIE_NAMES.REFRESH_TOKEN], vendorId, getDeviceMeta(req), getVendorConfig(req)
        );
        // A dead session's cookies are useless - remove them.
        if (!result.isSuccess) clearAuthCookies(res);
        return sendWithSession(res, result);
    } catch (error) {
        logger.logException('Exception in authController.refreshToken', { vendorId: req.vendorId, error });
    }
};

const logout = async (req, res) => {
    try {
        const vendorId = req.vendorId;
        const result = await authService.logout(req.cookies?.[COOKIE_NAMES.REFRESH_TOKEN]);
        clearAuthCookies(res);
        return common.sendResult(res, result);
    } catch (error) {
        logger.logException('Exception in authController.logout', { vendorId: req.vendorId, error });
    }
};

const logoutAll = async (req, res) => {
    try {
        const vendorId = req.vendorId;
        const result = await authService.logoutAllDevices(req.user._id);
        clearAuthCookies(res);
        return common.sendResult(res, result);
    } catch (error) {
        logger.logException('Exception in authController.logoutAll', { vendorId: req.vendorId, userId: req.user?._id, error });
    }
};

const getMe = async (req, res) => {
    try {
        const vendorId = req.vendorId;
        const result = await authService.getCurrentUser(req.user, getVendorConfig(req));
        return common.sendResult(res, result, result.meta);
    } catch (error) {
        logger.logException('Exception in authController.getMe', { vendorId: req.vendorId, userId: req.user?._id, error });
    }
};

const requestPasswordResetOtp = async (req, res) => {
    try {
        const vendorId = req.vendorId;
        const result = await passwordResetService.requestOtp(req.body, vendorId, getVendorConfig(req));
        return common.sendResult(res, result);
    } catch (error) {
        logger.logException('Exception in authController.requestPasswordResetOtp', { vendorId: req.vendorId, email: req.body?.email, error });
    }
};

const resetPassword = async (req, res) => {
    try {
        const vendorId = req.vendorId;
        const result = await passwordResetService.resetPassword(req.body, vendorId, getVendorConfig(req));
        return common.sendResult(res, result);
    } catch (error) {
        logger.logException('Exception in authController.resetPassword', { vendorId: req.vendorId, email: req.body?.email, error });
    }
};

module.exports = {
    register,
    login,
    refreshToken,
    logout,
    logoutAll,
    getMe,
    requestPasswordResetOtp,
    resetPassword
};
