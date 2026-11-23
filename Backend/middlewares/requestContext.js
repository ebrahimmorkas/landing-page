const { AsyncLocalStorage } = require('async_hooks');
const crypto = require('crypto');

// Lets utils/logger.js's logException() reach the in-flight `req` (for
// vendorId, req.user, method/url/params/query/body) from anywhere in the
// controller/service call chain, without every logException(message, data)
// call site needing to pass req explicitly. Must be the very first middleware
// mounted in server.js so every downstream middleware/controller/service runs
// inside als.run().
const als = new AsyncLocalStorage();

const requestContext = (req, res, next) => {
    try {
        const requestId = crypto.randomUUID();
        res.setHeader('X-Request-Id', requestId);
        // res is kept too so logException() can answer a failed request itself
        // (a 500 carrying requestId as the error reference) - see utils/logger.js.
        als.run({ req, res, requestId, startedAt: Date.now() }, () => next());
    } catch (error) {
        // The logger itself depends on this context, so hand the error to
        // Express - errorHandler logs it.
        next(error);
    }
};

const getRequestContext = () => {
    try {
        return als.getStore() || null;
    } catch {
        // Called from inside the logger - must never throw.
        return null;
    }
};

module.exports = { requestContext, getRequestContext };
