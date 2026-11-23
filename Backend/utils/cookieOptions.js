const { COOKIE_NAMES } = require('../constants/authConstants');

// Both tokens live in HttpOnly cookies - page JavaScript can never read them.
//
// sameSite 'lax' is enough (and blocks cross-site POSTs, i.e. CSRF) because
// the API is always served from the vendor's own domain: vendorDetection
// needs that anyway. Each vendor domain therefore has its own cookies.
const isProduction = () => {
    try {
        return process.env.NODE_ENV === 'production';
    } catch (error) {
        throw error;
    }
};

const durationToMs = (value, fallbackMs) => {
    try {
        const match = /^(\d+)\s*([smhd])$/.exec(String(value || '').trim());
        if (!match) return fallbackMs;
        const unit = { s: 1000, m: 60 * 1000, h: 60 * 60 * 1000, d: 24 * 60 * 60 * 1000 }[match[2]];
        return Number(match[1]) * unit;
    } catch (error) {
        throw error;
    }
};

const baseCookieOptions = () => {
    try {
        return {
            httpOnly: true,
            secure: isProduction(),
            sameSite: 'lax'
        };
    } catch (error) {
        throw error;
    }
};

const accessTokenCookieOptions = () => {
    try {
        return {
            ...baseCookieOptions(),
            path: '/',
            maxAge: durationToMs(process.env.ACCESS_TOKEN_EXPIRY, 15 * 60 * 1000)
        };
    } catch (error) {
        throw error;
    }
};

// Only sent to /api/auth (refresh, logout) - never with ordinary requests.
const refreshTokenCookieOptions = () => {
    try {
        return {
            ...baseCookieOptions(),
            path: '/api/auth',
            maxAge: durationToMs(process.env.REFRESH_TOKEN_EXPIRY, 30 * 24 * 60 * 60 * 1000)
        };
    } catch (error) {
        throw error;
    }
};

const setAuthCookies = (res, { accessToken, refreshToken }) => {
    try {
        if (accessToken) res.cookie(COOKIE_NAMES.ACCESS_TOKEN, accessToken, accessTokenCookieOptions());
        // null after a refresh that didn't rotate - the browser keeps its cookie.
        if (refreshToken) res.cookie(COOKIE_NAMES.REFRESH_TOKEN, refreshToken, refreshTokenCookieOptions());
    } catch (error) {
        throw error;
    }
};

// clearCookie must get the same path as when it was set, minus maxAge.
const clearAuthCookies = (res) => {
    try {
        const { maxAge: _a, ...accessOptions } = accessTokenCookieOptions();
        const { maxAge: _r, ...refreshOptions } = refreshTokenCookieOptions();
        res.clearCookie(COOKIE_NAMES.ACCESS_TOKEN, accessOptions);
        res.clearCookie(COOKIE_NAMES.REFRESH_TOKEN, refreshOptions);
    } catch (error) {
        throw error;
    }
};

module.exports = {
    setAuthCookies,
    clearAuthCookies
};
