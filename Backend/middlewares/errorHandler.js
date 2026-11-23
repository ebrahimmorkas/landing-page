const common = require('../utils/common');
const logger = require('../utils/logger');

// A request error that is the caller's fault, not the server's: an
// unparsable JSON body, or any error already carrying a 4xx status.
const clientErrorStatus = (err) => {
    try {
        const status = err?.status || err?.statusCode;
        if (Number.isInteger(status) && status >= 400 && status < 500) {
            return status;
        }
        return null;
    } catch (error) {
        throw error;
    }
};

// Last middleware in server.js: catches anything thrown or next(err)'d outside
// a controller's own try/catch. Client errors get a plain 4xx with their
// message (403s go to AccessDenied); everything else goes through
// logException(), which saves the ErrorLog and answers with the 500 + error
// reference the Error page shows.
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
    try {
        const status = clientErrorStatus(err);
        if (status === 403) {
            return common.sendAccessDenied(res, err.expose === false ? undefined : err.message, { errorName: err.name });
        }
        if (status) {
            logger.logWarning('Request rejected by errorHandler', { error: err });
            return common.sendError(res, status, err.expose === false ? 'Invalid request.' : (err.message || 'Invalid request.'));
        }
        logger.logException('Unhandled exception reached errorHandler', { error: err });
    } catch (handlerErr) {
        logger.logException('Exception in errorHandler middleware', { error: handlerErr });
    }
};

// Answers any route that didn't match.
const notFoundHandler = (req, res) => {
    try {
        return common.sendError(res, 404, 'Route not found');
    } catch (error) {
        logger.logException('Exception in notFoundHandler middleware', { error });
    }
};

module.exports = {
    errorHandler,
    notFoundHandler
};
