const User = require('../models/User');
const logger = require('../utils/logger');
const common = require('../utils/common');
const { verifyAccessToken, isTokenError } = require('../utils/token');
const { COOKIE_NAMES } = require('../constants/authConstants');
const { STATUS } = require('../constants/statusConstants');

const PLEASE_LOG_IN = 'Please log in to continue.';

// The access token: the HttpOnly cookie, or an "Authorization: Bearer" header
// (handy for API tools like Postman).
const readAccessToken = (req) => {
    try {
        const fromCookie = req.cookies?.[COOKIE_NAMES.ACCESS_TOKEN];
        if (fromCookie) return fromCookie;

        const header = req.headers.authorization || '';
        return header.startsWith('Bearer ') ? header.slice(7) : null;
    } catch (error) {
        throw error;
    }
};

// Resolves the logged-in user, or explains why not:
//   { user } | { failure: 'NO_TOKEN' | 'INVALID_TOKEN' | 'NOT_FOUND' | 'INACTIVE' }
// Runs after vendorDetection: a token issued on another vendor's website is
// rejected here, so an account of website A can't act on website B.
const resolveUser = async (req) => {
    try {
        const token = readAccessToken(req);
        if (!token) return { failure: 'NO_TOKEN' };

        let decoded;
        try {
            decoded = verifyAccessToken(token);
        } catch (error) {
            if (isTokenError(error)) return { failure: 'INVALID_TOKEN' };
            throw error;
        }

        if (!req.vendorId || String(decoded.vendorId) !== String(req.vendorId)) {
            return { failure: 'INVALID_TOKEN' };
        }

        // Loaded fresh on every request, so deactivating a user or changing
        // their role takes effect immediately - not when the token expires.
        const user = await User.findOne({ _id: decoded.userId, vendorId: req.vendorId, status: { $ne: STATUS.DELETED } }).lean();
        if (!user) return { failure: 'NOT_FOUND' };
        if (user.status === STATUS.INACTIVE) return { failure: 'INACTIVE', userId: user._id };

        // Password changed after this token was issued -> log in again.
        if (user.passwordChangedAt && decoded.iat * 1000 < new Date(user.passwordChangedAt).getTime() - 1000) {
            return { failure: 'INVALID_TOKEN' };
        }

        return {
            user: {
                _id: user._id,
                vendorId: user.vendorId,
                role: user.role,
                isOwner: !!user.isOwner,
                roleId: user.roleId || null,
                name: user.name,
                email: user.email
            }
        };
    } catch (error) {
        throw error;
    }
};

// Required login. 401 = not logged in / session expired (the frontend then
// refreshes the session or shows the login page).
const authenticate = async (req, res, next) => {
    try {
        const { user, failure, userId } = await resolveUser(req);

        if (failure === 'INACTIVE') {
            return common.sendAccessDenied(res, 'Your account has been deactivated. Please contact the website owner.', {
                reason: 'ACCOUNT_INACTIVE', userId
            });
        }
        if (!user) {
            return common.sendError(res, 401, PLEASE_LOG_IN);
        }

        req.user = user;
        next();
    } catch (error) {
        logger.logException('Exception in authenticate middleware', { error });
    }
};

// Optional login, for pages that work for everyone but show more to a
// logged-in visitor (e.g. the home page). Sets req.user when logged in,
// otherwise carries on as a guest. An EXPIRED token still gets a 401 so the
// frontend refreshes the session instead of silently showing a guest view.
authenticate.optional = async (req, res, next) => {
    try {
        const { user, failure } = await resolveUser(req);
        if (user) {
            req.user = user;
        } else if (failure === 'INVALID_TOKEN' && readAccessToken(req)) {
            return common.sendError(res, 401, PLEASE_LOG_IN);
        }
        next();
    } catch (error) {
        logger.logException('Exception in authenticate.optional middleware', { error });
    }
};

module.exports = authenticate;
