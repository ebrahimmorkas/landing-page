const os = require('os');
const logger = require('../config/loggerConfig');
const { getRequestContext } = require('../middlewares/requestContext');

// Lazy require - the models pull in mongoose, and logger.js is required by
// very early code (e.g. middlewares) before the DB connection is
// necessarily ready. Delaying the require to first use avoids any
// module-load-order issues.
const models = {};
function getModel(name) {
    if (!models[name]) models[name] = require(`../models/${name}`);
    return models[name];
}

// Matched against whole key names (case-insensitive). Deliberately not a bare
// substring match on short words: /pin|card/ also hit "shippingAddress",
// "discardReason", "pincode" etc. and redacted harmless data.
const SENSITIVE_KEY_PATTERN = /^(password|passwd|pwd|newPassword|oldPassword|confirmPassword|currentPassword|pin|otp|cvv|cvc|secret|clientSecret|apiKey|api_key|privateKey|accessKeyId|secretAccessKey|credentials|authorization|cookie|set-cookie|cardNumber|card_number)$|token$|secret$|password$/i;

const MAX_REDACT_DEPTH = 8;

function isPlainObject(value) {
    if (value === null || typeof value !== 'object') return false;
    const proto = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
}

// Recursively masks any key matching SENSITIVE_KEY_PATTERN before a request
// body/params/query or extra call-site data ever reaches the database.
// Only plain objects/arrays are walked - Dates, ObjectIds, Buffers etc. are
// kept as-is (walking them would turn them into {} or internal fields), and
// circular references / very deep payloads are cut off instead of crashing.
function redact(value, depth = 0, seen = new WeakSet()) {
    if (value === null || typeof value !== 'object') return value;
    if (depth > MAX_REDACT_DEPTH) return '[TRUNCATED]';
    if (seen.has(value)) return '[CIRCULAR]';

    if (Array.isArray(value)) {
        seen.add(value);
        return value.map((item) => redact(item, depth + 1, seen));
    }

    if (value instanceof Error) return serializeError(value);
    if (!isPlainObject(value)) return value;

    seen.add(value);
    const clone = {};
    for (const [key, val] of Object.entries(value)) {
        clone[key] = SENSITIVE_KEY_PATTERN.test(key) ? '[REDACTED]' : redact(val, depth + 1, seen);
    }
    return clone;
}

// Keeps the fields that actually help debugging (Mongo/Redis/axios errors put
// useful info in `code` / `status`), not just message + stack.
function serializeError(error) {
    if (!error) return null;
    const serialized = {
        name: error.name,
        message: error.message,
        stack: error.stack
    };
    if (error.code !== undefined) serialized.code = error.code;
    if (error.status !== undefined) serialized.status = error.status;
    if (error.statusCode !== undefined) serialized.statusCode = error.statusCode;
    return serialized;
}

// Normalizes the shapes logException's `data` comes in as - a bare Error, or
// an object holding the Error under `error` or any other key (call sites use
// { err }, { mergeErr }, { fetchErr } too) - into { error, additionalData }.
function normalizeErrorData(data) {
    if (data instanceof Error) {
        return { error: data, additionalData: {} };
    }
    if (data && typeof data === 'object') {
        const errorKey = data.error instanceof Error
            ? 'error'
            : Object.keys(data).find((key) => data[key] instanceof Error);
        if (errorKey) {
            const { [errorKey]: error, ...additionalData } = data;
            return { error, additionalData };
        }
    }
    return { error: null, additionalData: data || {} };
}

// Mongoose buffers writes while disconnected and only fails after
// bufferTimeoutMS (10s). Skipping persistence when the DB isn't connected
// avoids piling up pending ErrorLog writes during an outage - the pino log
// still has the full record.
function isDbConnected() {
    try {
        const mongoose = require('mongoose');
        return mongoose.connection.readyState === 1;
    } catch {
        return false;
    }
}

// The request-related fields shared by ErrorLog and AccessDenied (see
// models/common/requestSnapshotFields.js). vendorId may be null - platform
// routes and background jobs have no vendor and are still recorded.
function buildRequestSnapshot(message, additionalData) {
    const ctx = getRequestContext();
    const req = ctx?.req || null;
    const { vendorId: explicitVendorId, ...restAdditionalData } = additionalData || {};

    return {
        vendorId: explicitVendorId || req?.vendorId || null,
        message,
        environment: process.env.NODE_ENV || 'development',
        server: { hostname: os.hostname(), pid: process.pid },
        requestId: ctx?.requestId || null,
        request: req ? {
            method: req.method,
            url: req.originalUrl,
            routePath: req.route?.path ? `${req.baseUrl || ''}${req.route.path}` : null,
            hostname: req.hostname || null,
            ip: req.ip,
            userAgent: req.headers?.['user-agent'] || null,
            headers: redact(req.headers),
            params: redact(req.params),
            query: redact(req.query),
            body: redact(req.body)
        } : null,
        user: req?.user ? {
            userId: req.user._id,
            role: req.user.role,
            isOwner: req.user.isOwner ?? null,
            roleId: req.user.roleId || null
        } : null,
        elapsedMs: ctx?.startedAt ? Date.now() - ctx.startedAt : null,
        additionalData: Object.keys(restAdditionalData).length ? redact(restAdditionalData) : null
    };
}

// Fire-and-forget: never awaited by callers, and every failure is swallowed
// (logged via pino only) so a DB hiccup can never turn a caught exception
// into an unhandled rejection or slow down the response.
async function persistRecord(modelName, document) {
    try {
        if (!isDbConnected()) return;
        await getModel(modelName).create(document);
    } catch (persistErr) {
        logger.error({ error: serializeError(persistErr) }, `Failed to persist ${modelName} document`);
    }
}

function persistErrorLog(message, error, additionalData, severity = 'ERROR') {
    return persistRecord('ErrorLog', {
        ...buildRequestSnapshot(message, additionalData),
        severity,
        errorName: error?.name || null,
        errorMessage: error?.message || null,
        errorCode: error?.code ?? null,
        stack: error?.stack || null
    });
}

// Adds the current requestId (when inside a request) so every log line of one
// request can be correlated with the X-Request-Id header and the ErrorLog.
function withRequestId(fields) {
    const requestId = getRequestContext()?.requestId;
    return requestId ? { requestId, ...fields } : fields;
}

// Signature kept as (success, failure, message, meta) for compatibility with
// existing call sites (e.g. services/redisService.js). The success/failure
// flags are unused. Also accepts the short form logInfo(message, meta) -
// config/redisConfig.js calls it that way once, which previously logged an
// undefined message.
function logInfo(success, failure, message, meta = {}) {
    if (typeof success === 'string') {
        meta = (failure && typeof failure === 'object') ? failure : {};
        message = success;
    }
    logger.info(withRequestId(redact(meta)), message);
}

// Per-request / per-cache-hit detail. Debug level only - not written unless
// LOG_LEVEL=debug, and never saved to the database.
function logDebug(message, meta = {}) {
    logger.debug(withRequestId(redact(meta)), message);
}

function writeLog(level, message, data, error, additionalData) {
    if (error) {
        logger[level](withRequestId({
            error: serializeError(error),
            ...redact(additionalData)
        }), message);
    } else {
        const fields = (data && typeof data === 'object') ? redact(data) : { data };
        logger[level](withRequestId(fields), message);
    }
}

// The body of the 500 logException() sends: the usual { success, message, data }
// shape, with data.errorReference = the requestId stored on the ErrorLog so the
// error page can show it and the developer can look the record up. The real
// error message is only included outside production; a stack never is.
function buildExceptionResponse(requestId, message, error) {
    const isDevelopment = (process.env.NODE_ENV || 'development') === 'development';
    return {
        success: false,
        message: 'Something went wrong. Please try again.',
        data: {
            errorReference: requestId || null,
            ...(isDevelopment ? { errorDetails: error?.message || message } : {})
        }
    };
}

// Answers the in-flight request with a 500 unless something already answered
// it (or there is no request, e.g. a background job). Never throws.
function sendExceptionResponse(message, error) {
    try {
        const ctx = getRequestContext();
        const res = ctx?.res;
        if (!res || res.headersSent || res.writableEnded) return;
        res.status(500).json(buildExceptionResponse(ctx.requestId, message, error));
    } catch (sendErr) {
        logger.error({ error: serializeError(sendErr) }, 'Failed to send the exception response');
    }
}

// The request FAILED: logs, saves an ErrorLog (severity ERROR) and answers the
// request with a 500 so the frontend shows the error page with the reference.
// Controllers' catch blocks call only this.
function logException(message, data = {}) {
    const { error, additionalData } = normalizeErrorData(data);
    writeLog('error', message, data, error, additionalData);

    // Not awaited on purpose - logException must stay a synchronous, fire-and-forget
    // call for every one of its call sites.
    persistErrorLog(message, error, additionalData, 'ERROR').catch(() => {});
    sendExceptionResponse(message, error);
}

// Something went wrong but the request CARRIES ON (a failed email, a Redis
// miss with a DB fallback, a background job): logs and saves an ErrorLog
// (severity WARNING) but never answers the request. Services use this.
function logWarning(message, data = {}) {
    const { error, additionalData } = normalizeErrorData(data);
    writeLog('warn', message, data, error, additionalData);
    persistErrorLog(message, error, additionalData, 'WARNING').catch(() => {});
}

// The request was REFUSED (403): logs, saves an AccessDenied document and
// answers with a 403 whose data.accessDeniedReference is the requestId, so
// the frontend shows the Access Denied page with the reference.
// `message` is shown to the user, so keep it user-friendly. Extra `data`
// (e.g. { vendorId, reason }) is stored in additionalData, never sent.
// `res` is optional - it defaults to the in-flight request's response.
function logAccessDenied(message, data = {}, res = null) {
    const additionalData = (data && typeof data === 'object') ? data : {};
    writeLog('warn', `Access denied: ${message}`, additionalData, null, null);
    persistRecord('AccessDenied', buildRequestSnapshot(message, additionalData)).catch(() => {});

    try {
        const ctx = getRequestContext();
        const target = res || ctx?.res;
        if (!target || target.headersSent || target.writableEnded) return;
        target.status(403).json({
            success: false,
            message,
            data: { accessDeniedReference: ctx?.requestId || null }
        });
    } catch (sendErr) {
        logger.error({ error: serializeError(sendErr) }, 'Failed to send the access denied response');
    }
}

// For process-level failures outside any request (uncaughtException,
// unhandledRejection - see server.js). Logs and saves an ErrorLog; there is
// no request to answer.
function logFatal(message, error) {
    const err = error instanceof Error ? error : new Error(String(error));
    writeLog('fatal', message, {}, err, {});
    return persistErrorLog(message, err, {}, 'ERROR');
}

module.exports = {
    logDebug,
    logInfo,
    logException,
    logWarning,
    logAccessDenied,
    logFatal
};
