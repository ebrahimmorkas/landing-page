const RefreshToken = require('../models/RefreshToken');
const User = require('../models/User');
const common = require('../utils/common');
const audit = require('../utils/audit');
const { generateAccessToken, generateRefreshToken, verifyRefreshToken, isTokenError, hashToken } = require('../utils/token');
const { STATUS } = require('../constants/statusConstants');

// Refresh tokens rotate on every refresh. Two ways a browser can end up
// holding a token the server already rotated away from - both handled in
// refreshSession(), and both relying on the rotation being ATOMIC:
//
// 1. Concurrent refreshes with the same cookie (two tabs, rapid reloads).
//    Only the request that wins the compare-and-swap rotates and sets a new
//    cookie; the others get an access token only. A request presenting the
//    previous token within CONCURRENT_WINDOW_MS of a rotation is one of
//    these racers.
// 2. A rotation whose response never reached the browser (reload aborted the
//    fetch, network drop). The previous token stays usable for
//    LOST_RESPONSE_GRACE_MS; presenting it after the concurrent window
//    rotates again so the browser gets a working cookie. Must exceed the
//    access token lifetime (15m).
const CONCURRENT_WINDOW_MS = 5 * 1000;
const LOST_RESPONSE_GRACE_MS = 30 * 60 * 1000;

const SESSION_EXPIRED = 'Your session has expired. Please log in again.';

const buildAccessToken = (user) => {
    try {
        return generateAccessToken({
            userId: String(user._id),
            vendorId: String(user.vendorId),
            role: user.role
        });
    } catch (error) {
        throw error;
    }
};

const buildRefreshToken = (user) => {
    try {
        const token = generateRefreshToken({ userId: String(user._id), vendorId: String(user.vendorId) });
        const decoded = verifyRefreshToken(token);
        return { token, expiresAt: new Date(decoded.exp * 1000) };
    } catch (error) {
        throw error;
    }
};

// New login: a new session document + both tokens.
const issueSession = async (user, deviceMeta) => {
    try {
        const accessToken = buildAccessToken(user);
        const refresh = buildRefreshToken(user);

        await RefreshToken.create({
            vendorId: user.vendorId,
            userId: user._id,
            tokenHash: hashToken(refresh.token),
            userAgent: deviceMeta.userAgent,
            ip: deviceMeta.ip,
            expiresAt: refresh.expiresAt,
            ...audit.createAudit(user._id)
        });

        return { accessToken, refreshToken: refresh.token };
    } catch (error) {
        throw error;
    }
};

// Verifies a refresh token; null when it's invalid/expired (expected) - a
// real failure (e.g. missing secret) still throws.
const decodeRefreshToken = (token) => {
    try {
        return verifyRefreshToken(token);
    } catch (error) {
        if (isTokenError(error)) return null;
        throw error;
    }
};

// Finds the session for an incoming refresh token - as its current token, or
// as the token it just rotated away from (inside the grace window). One query:
// each $or branch uses its own index (tokenHash / previousTokenHash).
const findSessionForToken = async (decoded, incomingHash, vendorId) => {
    try {
        const session = await RefreshToken.findOne({
            userId: decoded.userId,
            vendorId,
            status: STATUS.ACTIVE,
            $or: [
                { tokenHash: incomingHash },
                { previousTokenHash: incomingHash, previousTokenExpiresAt: { $gt: new Date() } }
            ]
        }).select('tokenHash previousTokenHash rotatedAt expiresAt').lean();

        if (!session) return { session: null, isCurrentToken: false };
        return { session, isCurrentToken: session.tokenHash === incomingHash };
    } catch (error) {
        throw error;
    }
};

// Atomically swaps the session's token. Returns the new refresh token, or
// null when another request rotated first.
const rotateSession = async (session, user, incomingHash, isCurrentToken, deviceMeta) => {
    try {
        const refresh = buildRefreshToken(user);

        // Guard = exactly the state we read. If anything rotated in between,
        // this matches nothing and we lose the race.
        const guard = isCurrentToken
            ? { _id: session._id, tokenHash: incomingHash, status: STATUS.ACTIVE }
            : { _id: session._id, tokenHash: session.tokenHash, previousTokenHash: incomingHash, status: STATUS.ACTIVE };

        const now = new Date();
        const rotated = await RefreshToken.findOneAndUpdate(guard, {
            $set: {
                tokenHash: hashToken(refresh.token),
                // Rotating from the current token -> it becomes the previous one.
                // Re-rotating because the browser never got the last new token ->
                // keep the token it DOES hold as the previous one.
                previousTokenHash: isCurrentToken ? session.tokenHash : incomingHash,
                previousTokenExpiresAt: new Date(now.getTime() + LOST_RESPONSE_GRACE_MS),
                rotatedAt: now,
                expiresAt: refresh.expiresAt,
                lastUsedAt: now,
                userAgent: deviceMeta.userAgent,
                ip: deviceMeta.ip,
                ...audit.updateAudit(user._id)
            }
        });

        return rotated ? refresh.token : null;
    } catch (error) {
        throw error;
    }
};

// Refresh: verify -> find session -> rotate (or join a rotation already in
// flight). `canUserLogIn(user)` lets the caller veto (e.g. visitor login
// switched off since the session started).
// Returns returnResult; meta = { user, accessToken, refreshToken (null when
// this request did not rotate - leave the browser's cookie alone) }.
const refreshSession = async (incomingRefreshToken, vendorId, deviceMeta, canUserLogIn) => {
    try {
        if (!incomingRefreshToken) {
            return common.returnResult(false, 401, SESSION_EXPIRED);
        }

        const decoded = decodeRefreshToken(incomingRefreshToken);
        // A token from another vendor's website is not valid here.
        if (!decoded || String(decoded.vendorId) !== String(vendorId)) {
            return common.returnResult(false, 401, SESSION_EXPIRED);
        }

        const incomingHash = hashToken(incomingRefreshToken);
        const { session, isCurrentToken } = await findSessionForToken(decoded, incomingHash, vendorId);
        if (!session || session.expiresAt < new Date()) {
            return common.returnResult(false, 401, SESSION_EXPIRED);
        }

        const user = await User.findOne({ _id: decoded.userId, vendorId, status: STATUS.ACTIVE }).lean();
        if (!user || !(await canUserLogIn(user))) {
            await RefreshToken.deleteOne({ _id: session._id });
            return common.returnResult(false, 401, SESSION_EXPIRED);
        }

        // Presenting the PREVIOUS token right after a rotation = racing that
        // rotation's own response: don't rotate again.
        const isRacingRotation = !isCurrentToken
            && session.rotatedAt
            && (Date.now() - session.rotatedAt.getTime()) < CONCURRENT_WINDOW_MS;

        let newRefreshToken = null;
        if (!isRacingRotation) {
            newRefreshToken = await rotateSession(session, user, incomingHash, isCurrentToken, deviceMeta);
            if (!newRefreshToken) {
                // Lost the race - fine, unless the session was logged out meanwhile.
                const stillThere = await RefreshToken.exists({ _id: session._id, status: STATUS.ACTIVE });
                if (!stillThere) {
                    return common.returnResult(false, 401, SESSION_EXPIRED);
                }
            }
        }

        return common.returnResult(true, 200, 'Session renewed', {
            user,
            accessToken: buildAccessToken(user),
            refreshToken: newRefreshToken
        });
    } catch (error) {
        throw error;
    }
};

// Logout of one browser: deletes the session the refresh token belongs to.
const revokeSessionByToken = async (incomingRefreshToken) => {
    try {
        if (!incomingRefreshToken) return;
        const incomingHash = hashToken(incomingRefreshToken);
        await RefreshToken.deleteOne({ $or: [{ tokenHash: incomingHash }, { previousTokenHash: incomingHash }] });
    } catch (error) {
        throw error;
    }
};

// Logout everywhere - also used after a password change / reset, and when an
// account is deactivated or deleted.
const revokeAllSessions = async (userId) => {
    try {
        const result = await RefreshToken.deleteMany({ userId });
        return result.deletedCount || 0;
    } catch (error) {
        throw error;
    }
};

module.exports = {
    issueSession,
    refreshSession,
    revokeSessionByToken,
    revokeAllSessions
};
