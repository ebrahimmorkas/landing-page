const jwt = require('jsonwebtoken');
const crypto = require('crypto');

const ACCESS_TOKEN_EXPIRY = process.env.ACCESS_TOKEN_EXPIRY || '15m';
const REFRESH_TOKEN_EXPIRY = process.env.REFRESH_TOKEN_EXPIRY || '30d';

// Read lazily (not at module load) so dotenv has always run first.
const getSecret = (name) => {
    try {
        const secret = process.env[name];
        if (!secret) {
            throw new Error(`${name} is not set in the environment`);
        }
        return secret;
    } catch (error) {
        throw error;
    }
};

// { userId, vendorId, role } - kept small; authenticate loads the rest of the
// user from the database on every request, so a deactivated user or changed
// role takes effect immediately.
const generateAccessToken = (payload) => {
    try {
        return jwt.sign(payload, getSecret('ACCESS_TOKEN_SECRET'), { expiresIn: ACCESS_TOKEN_EXPIRY });
    } catch (error) {
        throw error;
    }
};

// jti makes every token unique even when two are signed for the same user in
// the same second (iat has second precision) - otherwise rotation could hand
// back a token identical to the one it just replaced.
const generateRefreshToken = (payload) => {
    try {
        return jwt.sign({ ...payload, jti: crypto.randomUUID() }, getSecret('REFRESH_TOKEN_SECRET'), {
            expiresIn: REFRESH_TOKEN_EXPIRY
        });
    } catch (error) {
        throw error;
    }
};

// Both verify functions throw on an invalid/expired token - callers that
// treat that as "not logged in" catch it themselves.
const verifyAccessToken = (token) => {
    try {
        return jwt.verify(token, getSecret('ACCESS_TOKEN_SECRET'));
    } catch (error) {
        throw error;
    }
};

const verifyRefreshToken = (token) => {
    try {
        return jwt.verify(token, getSecret('REFRESH_TOKEN_SECRET'));
    } catch (error) {
        throw error;
    }
};

// True for the errors jwt.verify throws for a bad/expired token (as opposed
// to a real failure such as a missing secret).
const isTokenError = (error) => {
    try {
        return error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError || error instanceof jwt.NotBeforeError;
    } catch (err) {
        throw err;
    }
};

// Refresh tokens and OTPs are never stored raw - only their SHA-256 hash.
const hashToken = (token) => {
    try {
        return crypto.createHash('sha256').update(String(token)).digest('hex');
    } catch (error) {
        throw error;
    }
};

module.exports = {
    generateAccessToken,
    generateRefreshToken,
    verifyAccessToken,
    verifyRefreshToken,
    isTokenError,
    hashToken
};
