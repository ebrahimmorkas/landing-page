const mongoose = require('mongoose');
const vendorService = require('../services/vendorService');
const logger = require('../utils/logger');
const common = require('../utils/common');
const { normalizeDomain } = require('../utils/domain');
const { STATUS } = require('../constants/statusConstants');

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

// The domain the visitor opened. req.hostname is the Host header, or
// X-Forwarded-Host when the app runs behind a proxy ('trust proxy' in
// server.js) - so the landing page's domain reaches here even when the
// frontend host forwards /api calls to this backend.
//
// Local development has no real domain, so outside production a localhost
// request is treated as DEV_VENDOR_DOMAIN (from .env).
const resolveRequestDomain = (req) => {
    try {
        const hostname = normalizeDomain(req.hostname || '');
        const isProduction = process.env.NODE_ENV === 'production';
        const devVendorDomain = normalizeDomain(process.env.DEV_VENDOR_DOMAIN || '');

        if (!isProduction && devVendorDomain && LOCAL_HOSTNAMES.has(hostname)) {
            return devVendorDomain;
        }
        return hostname;
    } catch (error) {
        throw error;
    }
};

// Finds the vendor that owns the request's domain and sets:
//   req.vendorId   - ObjectId, what every vendor-scoped service uses
//   req.vendorData - the vendor document (name, domains, status...)
// Unknown domain -> 404. Vendor deactivated by the platform owner -> 403
// (recorded in AccessDenied).
const vendorDetection = async (req, res, next) => {
    try {
        const domain = resolveRequestDomain(req);
        if (!domain) {
            return common.sendError(res, 400, 'Could not determine the website domain.');
        }

        const vendor = await vendorService.fetchVendorByDomain(domain);
        if (!vendor) {
            // Debug only: bots trigger this on every request with a random Host.
            logger.logDebug('No vendor for domain', { domain, hostname: req.hostname });
            return common.sendError(res, 404, 'Website not found. Please check the address.');
        }

        // Cached documents come back from Redis as plain JSON, so _id may be
        // a string - always hand downstream code a real ObjectId.
        req.vendorId = new mongoose.Types.ObjectId(String(vendor._id));

        if (vendor.status !== STATUS.ACTIVE) {
            return common.sendAccessDenied(res, 'This website is currently unavailable.', {
                vendorId: req.vendorId,
                domain,
                reason: 'VENDOR_INACTIVE'
            });
        }

        req.vendorData = vendor;
        next();
    } catch (error) {
        // Answers the request with a 500 + error reference itself.
        logger.logException('Exception in vendorDetection middleware', { error });
    }
};

module.exports = vendorDetection;
