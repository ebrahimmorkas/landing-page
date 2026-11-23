const logger = require('./logger');

const sendSuccess = (res, statusCode, message, data = null) => {
    try {
        // Same guard as sendError - never answer a request twice.
        if (res.headersSent) return;
        const payload = { success: true, message };
        if (data !== null) payload.data = data;
        return res.status(statusCode).json(payload);
    } catch (error) {
        throw error;
    }
};

const sendError = (res, statusCode, message, errors = null) => {
    try {
        // logException() may already have answered this request with a 500
        // (error page + reference) - a second response would throw
        // ERR_HTTP_HEADERS_SENT.
        if (res.headersSent) return;
        const payload = { success: false, message };
        if (errors) payload.errors = errors;
        return res.status(statusCode).json(payload);
    } catch (error) {
        throw error;
    }
};

// Every 403 goes through here: records an AccessDenied document and answers
// with the reference the frontend's Access Denied page shows. `message` is
// shown to the user; `data` (e.g. { reason }) is only stored.
const sendAccessDenied = (res, message = 'You do not have access to this.', data = {}) => {
    try {
        if (res.headersSent) return;
        return logger.logAccessDenied(message, data, res);
    } catch (error) {
        throw error;
    }
};

// What a service returns for an expected outcome (success, 404, 409...).
// Unexpected errors are thrown instead and caught by the controller.
// For a 403, put anything worth recording (e.g. { reason }) in meta.
const returnResult = (isSuccess, statusCode, message, meta = {}) => {
    try {
        return { isSuccess, statusCode, message, meta };
    } catch (error) {
        throw error;
    }
};

// Answers the request from a service's returnResult().
const sendResult = (res, result, data = null) => {
    try {
        if (!result.isSuccess) {
            if (result.statusCode === 403) {
                return sendAccessDenied(res, result.message, result.meta);
            }
            return sendError(res, result.statusCode, result.message);
        }
        return sendSuccess(res, result.statusCode, result.message, data);
    } catch (error) {
        throw error;
    }
};

module.exports = {
    sendSuccess,
    sendError,
    sendAccessDenied,
    returnResult,
    sendResult
};
