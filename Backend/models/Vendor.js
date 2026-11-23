const mongoose = require('mongoose');
const { auditFields } = require('./common/baseFields');

// A vendor (tenant) on the platform. Its _id IS the vendorId stored on every
// vendor-owned model, so it has no vendorId field of its own.
//
// middlewares/vendorDetection.js finds the vendor of a request by matching
// the request's domain against `domains`.
const vendorSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 150
    },
    // Normalized with utils/domain.js (lowercase, no scheme/port/"www.").
    // Unique across ALL vendors: a domain can only ever point to one vendor.
    // Deleting a vendor moves its domains to releasedDomains so they can be
    // given to another vendor.
    domains: {
        type: [{ type: String, trim: true, lowercase: true }],
        default: []
    },
    releasedDomains: {
        type: [String],
        default: []
    },

    ...auditFields
}, {
    timestamps: true
});

vendorSchema.index({ domains: 1 }, { unique: true, partialFilterExpression: { 'domains.0': { $exists: true } } });

module.exports = mongoose.model('Vendor', vendorSchema);
