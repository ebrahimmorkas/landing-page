const crypto = require('crypto');
const mongoose = require('mongoose');
const logger = require('./logger');
const audit = require('./audit');
const { STATUS } = require('../constants/statusConstants');
const { PAGINATION } = require('../constants/paginationConstants');

// =============================================================================
// Responses: service -> controller -> frontend
// =============================================================================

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

// =============================================================================
// Validation helpers
// =============================================================================

// A real ObjectId or its 24-char hex string. (mongoose.Types.ObjectId.isValid,
// used in e-commercev2, also accepts ANY 12-character string such as
// "hello-world!", which then matches nothing or the wrong document.)
const isValidObjectId = (id) => {
    try {
        return !!id && mongoose.isObjectIdOrHexString(id);
    } catch (error) {
        throw error;
    }
};

// Validates one id or an array of ids.
//   { valid: true }  |  { valid: false, message, invalidIds? }
const validateObjectId = (ids) => {
    try {
        if (Array.isArray(ids)) {
            if (ids.length === 0) {
                return { valid: false, message: 'At least one ID is required.' };
            }
            const invalidIds = ids.filter((id) => !isValidObjectId(id));
            if (invalidIds.length > 0) {
                return { valid: false, message: 'One or more IDs are invalid.', invalidIds };
            }
            return { valid: true };
        }

        if (!ids) {
            return { valid: false, message: 'ID is required.' };
        }
        if (!isValidObjectId(ids)) {
            return { valid: false, message: 'Invalid ID format.' };
        }
        return { valid: true };
    } catch (error) {
        throw error;
    }
};

// Checks that a registered Mongoose model was passed.
const validateModelExists = (Model) => {
    try {
        if (!Model || typeof Model !== 'function' || !Model.modelName) {
            return { valid: false, message: 'Invalid Model provided.' };
        }
        if (!mongoose.modelNames().includes(Model.modelName)) {
            return { valid: false, message: `Model "${Model.modelName}" is not present.` };
        }
        return { valid: true };
    } catch (error) {
        throw error;
    }
};

// User text used inside a MongoDB $regex (search boxes): every regex special
// character is escaped, so "a.b" matches "a.b" only and can't be used for a
// slow/catastrophic pattern.
const escapeRegex = (text) => {
    try {
        return String(text ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    } catch (error) {
        throw error;
    }
};

// A MongoDB unique-index violation (E11000).
const isDuplicateKeyError = (error) => {
    try {
        return error?.code === 11000;
    } catch (err) {
        throw err;
    }
};

// =============================================================================
// Id encoding (reversible, URL-safe) and secret encryption (at rest)
// =============================================================================

const ID_ENCRYPTION_ALGORITHM = 'aes-256-cbc';
const SECRET_ENCRYPTION_ALGORITHM = 'aes-256-gcm';
const loadedKeys = {};

// Reads a hex key from .env once, on first use. e-commercev2 silently used a
// random key when it was missing, so every encoded id / stored secret broke
// on the next restart. Here: production refuses to run without it;
// development uses a temporary key and logs a warning.
const getHexKey = (envName, byteLength) => {
    try {
        if (loadedKeys[envName]) return loadedKeys[envName];

        const raw = process.env[envName];
        let key;
        if (raw) {
            if (!/^[0-9a-fA-F]+$/.test(raw) || raw.length !== byteLength * 2) {
                throw new Error(`${envName} must be ${byteLength * 2} hex characters (${byteLength} bytes).`);
            }
            key = Buffer.from(raw, 'hex');
        } else if (process.env.NODE_ENV === 'production') {
            throw new Error(`${envName} is not set. Add it to .env (${byteLength * 2} hex characters).`);
        } else {
            key = crypto.randomBytes(byteLength);
            logger.logWarning(`${envName} is not set - using a temporary key. Values encoded/encrypted now will not decode after a restart.`);
        }

        loadedKeys[envName] = key;
        return key;
    } catch (error) {
        throw error;
    }
};

// Raw Mongo ObjectId -> opaque string safe for a URL. Deterministic (fixed IV)
// on purpose, so the same id always gives the same string.
const encodeId = (id) => {
    try {
        if (!id) return null;
        const cipher = crypto.createCipheriv(
            ID_ENCRYPTION_ALGORITHM,
            getHexKey('ID_ENCRYPTION_KEY', 32),
            getHexKey('ID_ENCRYPTION_IV', 16)
        );
        return cipher.update(id.toString(), 'utf8', 'base64url') + cipher.final('base64url');
    } catch (error) {
        throw error;
    }
};

// Reverse of encodeId. Throws on a tampered value - use tryDecodeId for
// anything that comes from the client.
const decodeId = (encodedId) => {
    try {
        if (!encodedId) return null;
        const decipher = crypto.createDecipheriv(
            ID_ENCRYPTION_ALGORITHM,
            getHexKey('ID_ENCRYPTION_KEY', 32),
            getHexKey('ID_ENCRYPTION_IV', 16)
        );
        return decipher.update(String(encodedId), 'base64url', 'utf8') + decipher.final('utf8');
    } catch (error) {
        throw error;
    }
};

// decodeId for values sent by the client: a tampered/garbage value (or one
// that doesn't decode to a valid ObjectId) gives null instead of throwing, so
// the caller can answer with a plain 400.
const tryDecodeId = (encodedId) => {
    try {
        const decoded = decodeId(encodedId);
        return isValidObjectId(decoded) ? decoded : null;
    } catch (error) {
        // A missing key in production is a configuration error, not bad input.
        if (/is not set|hex characters/.test(error?.message || '')) throw error;
        return null;
    }
};

// Encrypts a real secret (e.g. a vendor's third-party API key) for storage.
// Random IV + GCM auth tag per call - never deterministic, unlike encodeId.
// Output: "iv:authTag:data" (hex).
const encryptSecret = (plainText) => {
    try {
        if (plainText === null || plainText === undefined || plainText === '') return null;
        const iv = crypto.randomBytes(12);
        const cipher = crypto.createCipheriv(SECRET_ENCRYPTION_ALGORITHM, getHexKey('CREDENTIALS_ENCRYPTION_KEY', 32), iv);
        const encrypted = Buffer.concat([cipher.update(String(plainText), 'utf8'), cipher.final()]);
        return [iv.toString('hex'), cipher.getAuthTag().toString('hex'), encrypted.toString('hex')].join(':');
    } catch (error) {
        throw error;
    }
};

// Reverse of encryptSecret. Throws if the value was tampered with or the key changed.
const decryptSecret = (encryptedText) => {
    try {
        if (!encryptedText) return null;
        const parts = String(encryptedText).split(':');
        if (parts.length !== 3) throw new Error('Malformed encrypted value.');
        const [ivHex, authTagHex, dataHex] = parts;
        const decipher = crypto.createDecipheriv(
            SECRET_ENCRYPTION_ALGORITHM,
            getHexKey('CREDENTIALS_ENCRYPTION_KEY', 32),
            Buffer.from(ivHex, 'hex')
        );
        decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
        return Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]).toString('utf8');
    } catch (error) {
        throw error;
    }
};

// =============================================================================
// Feature switches
// =============================================================================

const DEFAULT_FEATURE_OFF_MESSAGE = 'This feature is not available on your website.';

// A feature is ON only when it is ON in BOTH WebsiteMaster (platform-wide) and
// the vendor's CompanyMaster, and both documents are active. A missing field
// name means "always on". Returns a returnResult - a 403 carries the reason,
// so sendResult records it in AccessDenied.
//
// Two call styles are accepted:
//   checkFeatureOnOrOff(flag, websiteMaster, companyMaster)
//       - same field name on both documents (this project's style)
//   checkFeatureOnOrOff(vendorId, websiteMaster, companyMaster, websiteMasterField, companyMasterField)
//       - e-commercev2's style, so code copied from there works unchanged.
//         vendorId is only recorded in the 403 meta.
// Synchronous, but `await checkFeatureOnOrOff(...)` (as e-commercev2 does) works too.
//
// The 403 message is WebsiteMaster.temporaryFeatureOffMessage (platform off)
// or WebsiteMaster.featureDisabledForVendorMessage (vendor off) when those
// fields are set, as in e-commercev2; otherwise a default message.
//
// e-commercev2 bugs fixed: it crashed when WebsiteMaster or CompanyMaster was
// missing (null), ignored their active/inactive status, treated any truthy
// value (e.g. the string "false") as ON, and its message was undefined when
// the message fields weren't set.
const checkFeatureOnOrOff = (...args) => {
    try {
        const isEcommerceStyle = args.length >= 4 && (typeof args[3] === 'string' || typeof args[4] === 'string');
        const [vendorId, websiteMaster, companyMaster, websiteMasterField, companyMasterField] = isEcommerceStyle
            ? [args[0], args[1], args[2], args[3], args[4] || args[3]]
            : [null, args[1], args[2], args[0], args[0]];

        if (!websiteMasterField && !companyMasterField) return returnResult(true, 200, 'Feature is on');

        const denied = (disabledAt, messageField) => returnResult(
            false,
            403,
            websiteMaster?.[messageField] || DEFAULT_FEATURE_OFF_MESSAGE,
            {
                reason: 'FEATURE_OFF',
                feature: disabledAt === 'PLATFORM' ? websiteMasterField : companyMasterField,
                disabledAt,
                ...(vendorId ? { vendorId } : {})
            }
        );

        if (websiteMasterField && (websiteMaster?.status !== STATUS.ACTIVE || websiteMaster[websiteMasterField] !== true)) {
            return denied('PLATFORM', 'temporaryFeatureOffMessage');
        }
        if (companyMasterField && (companyMaster?.status !== STATUS.ACTIVE || companyMaster[companyMasterField] !== true)) {
            return denied('VENDOR', 'featureDisabledForVendorMessage');
        }
        return returnResult(true, 200, 'Feature is on');
    } catch (error) {
        throw error;
    }
};

// =============================================================================
// Generic database helpers
//
// They work on any model that spreads auditFields (models/common/baseFields)
// and all return a returnResult(), so a service can return them as-is.
//
// `idOrFilter`: a document _id, OR a filter object for documents that are
// found some other way (e.g. a vendor's single CompanySettings: { vendorId }).
// `vendorId`:   scopes the query to that vendor; null = not vendor-scoped
//               (global models such as Vendor or WebsiteMaster).
//
// Common options:
//   label      - name used in messages: 'Role' -> "Role not found"
//   key        - meta key of the document: 'role' -> result.meta.role
//   listLabel / listKey - same for lists (default label + 's', key + 's')
//   filter     - extra conditions, e.g. { status: 'A' } or { role: 'vendor' }
//   select, populate, sort - passed to the query
//   includeDeleted - also match soft-deleted documents (default false)
//   notFoundMessage, duplicateMessage - override the default messages
// =============================================================================

// Audit fields and identity fields a generic update must never overwrite:
// status changes go through setActiveStatusTo*/softDelete, ownership never moves.
const PROTECTED_FIELDS = new Set([
    '_id', 'vendorId', 'status', 'createdAt', 'updatedAt', 'createdBy', 'updatedBy',
    'deletedBy', 'deletedDate', 'activeMarkedBy', 'activeMarkedDate', 'inActiveMarkedBy', 'inActiveMarkedDate'
]);

const resolveLabels = (options = {}) => {
    try {
        const label = options.label || 'Document';
        const key = options.key || 'document';
        return {
            label,
            key,
            listLabel: options.listLabel || `${label}s`,
            listKey: options.listKey || `${key}s`
        };
    } catch (error) {
        throw error;
    }
};

const isPlainFilter = (value) => {
    try {
        return !!value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof mongoose.Types.ObjectId);
    } catch (error) {
        throw error;
    }
};

// Builds the query for one document. Returns { filter } or { error } (a returnResult).
const buildTargetFilter = (idOrFilter, vendorId, options = {}) => {
    try {
        const filter = {};
        if (isPlainFilter(idOrFilter)) {
            Object.assign(filter, idOrFilter);
        } else {
            const idCheck = validateObjectId(idOrFilter);
            if (!idCheck.valid) return { error: returnResult(false, 400, idCheck.message) };
            filter._id = idOrFilter;
        }

        if (vendorId !== null && vendorId !== undefined) {
            const vendorCheck = validateObjectId(vendorId);
            if (!vendorCheck.valid) return { error: returnResult(false, 400, 'Invalid vendor id.') };
            filter.vendorId = vendorId;
        }

        Object.assign(filter, options.filter || {});
        // An explicit status condition in options.filter wins over "not deleted".
        if (!options.includeDeleted && filter.status === undefined) Object.assign(filter, audit.notDeleted());
        return { filter };
    } catch (error) {
        throw error;
    }
};

const checkModel = (Model) => {
    try {
        const modelCheck = validateModelExists(Model);
        return modelCheck.valid ? null : returnResult(false, 500, modelCheck.message);
    } catch (error) {
        throw error;
    }
};

const applyQueryOptions = (query, options = {}) => {
    try {
        if (options.select) query.select(options.select);
        if (options.populate) query.populate(options.populate);
        if (options.sort) query.sort(options.sort);
        return query.lean();
    } catch (error) {
        throw error;
    }
};

// Removes protected fields (and undefined values) from update data.
const sanitizeUpdateData = (data = {}) => {
    try {
        return Object.fromEntries(
            Object.entries(data).filter(([field, value]) => !PROTECTED_FIELDS.has(field) && value !== undefined)
        );
    } catch (error) {
        throw error;
    }
};

const uniqueIds = (ids) => {
    try {
        return [...new Map(ids.map((id) => [String(id), id])).values()];
    } catch (error) {
        throw error;
    }
};

// Normalises page/limit from the client: whole numbers, page >= 1,
// 1 <= limit <= MAX_PAGE_SIZE.
const resolvePagination = (options = {}) => {
    try {
        const toInt = (value, fallback) => {
            const number = Number.parseInt(value, 10);
            return Number.isInteger(number) && number > 0 ? number : fallback;
        };
        const page = toInt(options.page, PAGINATION.DEFAULT_PAGE);
        const limit = Math.min(toInt(options.limit, PAGINATION.DEFAULT_PAGE_SIZE), PAGINATION.MAX_PAGE_SIZE);
        return { page, limit, skip: (page - 1) * limit };
    } catch (error) {
        throw error;
    }
};

// One page of the non-deleted documents of a model (for the vendor, when
// given). Always paginated - a whole collection is never loaded:
//   options.page (default 1), options.limit (default 20, max 100)
// meta = { [listKey]: documents, pagination: { page, limit, total, totalPages } }
// The page and the total are read in parallel. Every filter/sort used here
// needs an index starting with vendorId on the model.
// e-commercev2 bugs fixed: it mutated the caller's filter object, set
// `vendorId: undefined` when none was passed, and returned an array on
// success but an object on failure.
const getAll = async (Model, filter = {}, vendorId = null, options = {}) => {
    try {
        const modelError = checkModel(Model);
        if (modelError) return modelError;

        const { listLabel, listKey } = resolveLabels(options);
        const query = { ...filter };
        if (vendorId !== null && vendorId !== undefined) {
            if (!isValidObjectId(vendorId)) return returnResult(false, 400, 'Invalid vendor id.');
            query.vendorId = vendorId;
        }
        if (!options.includeDeleted && query.status === undefined) Object.assign(query, audit.notDeleted());

        const { page, limit, skip } = resolvePagination(options);
        const findQuery = Model.find(query).skip(skip).limit(limit);
        const [documents, total] = await Promise.all([
            applyQueryOptions(findQuery, { sort: { createdAt: -1 }, ...options }),
            Model.countDocuments(query)
        ]);

        return returnResult(true, 200, `${listLabel} fetched successfully`, {
            [listKey]: documents,
            pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) }
        });
    } catch (error) {
        throw error;
    }
};

// One non-deleted document. e-commercev2 bug fixed: no vendor check, so a
// vendor could read another vendor's document by guessing its id - and it
// also returned soft-deleted documents.
const getByID = async (Model, idOrFilter, vendorId = null, options = {}) => {
    try {
        const modelError = checkModel(Model);
        if (modelError) return modelError;

        const { label, key } = resolveLabels(options);
        const { filter, error } = buildTargetFilter(idOrFilter, vendorId, options);
        if (error) return error;

        const document = await applyQueryOptions(Model.findOne(filter), options);
        if (!document) return returnResult(false, 404, options.notFoundMessage || `${label} not found`);
        return returnResult(true, 200, `${label} fetched successfully`, { [key]: document });
    } catch (error) {
        throw error;
    }
};

// Checks that one id or every id in an array exists (non-deleted, and owned
// by the vendor when vendorId is given). A 404 lists the missing ids in
// meta.missingIds. e-commercev2 bugs fixed: soft-deleted documents counted as
// existing, and the result shape differed between failure kinds.
const checkWhetherDocumentExists = async (Model, ids, vendorId = null, options = {}) => {
    try {
        const modelError = checkModel(Model);
        if (modelError) return modelError;

        const { label, listLabel } = resolveLabels(options);
        const idCheck = validateObjectId(ids);
        if (!idCheck.valid) return returnResult(false, 400, idCheck.message, { invalidIds: idCheck.invalidIds || [] });

        const idArray = uniqueIds(Array.isArray(ids) ? ids : [ids]);
        const { filter, error } = buildTargetFilter({ _id: { $in: idArray } }, vendorId, options);
        if (error) return error;

        const existing = await Model.find(filter, { _id: 1 }).lean();
        const existingIds = new Set(existing.map((doc) => String(doc._id)));
        const missingIds = idArray.filter((id) => !existingIds.has(String(id)));

        if (missingIds.length > 0) {
            const message = options.notFoundMessage
                || (Array.isArray(ids) ? `One or more ${listLabel.toLowerCase()} not found.` : `${label} not found`);
            return returnResult(false, 404, message, { missingIds });
        }
        return returnResult(true, 200, Array.isArray(ids) ? `All ${listLabel.toLowerCase()} exist` : `${label} exists`);
    } catch (error) {
        throw error;
    }
};

// Checks that a vendor exists (non-deleted, active or inactive).
// Pass { filter: { status: 'A' } } to require an active vendor.
const checkVendorExists = async (vendorId, options = {}) => {
    try {
        // Required here, not at the top: models are loaded after utils.
        const Vendor = require('../models/Vendor');
        return await checkWhetherDocumentExists(Vendor, vendorId, null, { label: 'Vendor', ...options });
    } catch (error) {
        throw error;
    }
};

// Updates one non-deleted document with `data` and returns the updated copy.
// Protected fields (status, vendorId, audit fields...) in `data` are ignored;
// updatedBy is set from userId. Extra options: duplicateMessage (unique
// index clash -> 409).
const updateById = async (Model, idOrFilter, data, userId, vendorId = null, options = {}) => {
    try {
        const modelError = checkModel(Model);
        if (modelError) return modelError;

        const { label, key } = resolveLabels(options);
        const { filter, error } = buildTargetFilter(idOrFilter, vendorId, options);
        if (error) return error;

        const set = { ...sanitizeUpdateData(data), ...audit.updateAudit(userId) };
        try {
            const updated = await applyQueryOptions(
                Model.findOneAndUpdate(filter, { $set: set }, { returnDocument: 'after', runValidators: true }),
                options
            );
            if (!updated) return returnResult(false, 404, options.notFoundMessage || `${label} not found`);
            return returnResult(true, 200, `${label} updated successfully`, { [key]: updated });
        } catch (dbError) {
            if (isDuplicateKeyError(dbError)) {
                return returnResult(false, 409, options.duplicateMessage || `${label} already exists.`);
            }
            throw dbError;
        }
    } catch (error) {
        throw error;
    }
};

// Updates several documents at once with the same `data`.
//   ids = array of ids  -> exactly those (missing ones reported in meta.missingIds)
//   ids = null          -> EVERY non-deleted document matching options.filter
//                          (and the vendor) - options.filter is required then.
const updateMany = async (Model, ids, data, userId, vendorId = null, options = {}) => {
    try {
        const modelError = checkModel(Model);
        if (modelError) return modelError;

        const { listLabel } = resolveLabels(options);
        let target;
        let idArray = [];
        if (ids === null || ids === undefined) {
            if (!options.filter || Object.keys(options.filter).length === 0) {
                return returnResult(false, 400, 'A filter is required to update all documents.');
            }
            target = {};
        } else {
            const idCheck = validateObjectId(ids);
            if (!idCheck.valid) return returnResult(false, 400, idCheck.message, { invalidIds: idCheck.invalidIds || [] });
            idArray = uniqueIds(Array.isArray(ids) ? ids : [ids]);
            target = { _id: { $in: idArray } };
        }

        const { filter, error } = buildTargetFilter(target, vendorId, options);
        if (error) return error;

        let missingIds = [];
        if (idArray.length) {
            const existing = await Model.find(filter, { _id: 1 }).lean();
            const existingIds = new Set(existing.map((doc) => String(doc._id)));
            missingIds = idArray.filter((id) => !existingIds.has(String(id)));
        }

        const set = { ...sanitizeUpdateData(data), ...audit.updateAudit(userId) };
        try {
            const outcome = await Model.updateMany(filter, { $set: set }, { runValidators: true });
            if (outcome.matchedCount === 0) {
                return returnResult(false, 404, options.notFoundMessage || `No ${listLabel.toLowerCase()} found to update.`, { missingIds });
            }
            return returnResult(true, 200, `${outcome.matchedCount} ${listLabel.toLowerCase()} updated successfully`, {
                matchedCount: outcome.matchedCount,
                modifiedCount: outcome.modifiedCount,
                missingIds
            });
        } catch (dbError) {
            if (isDuplicateKeyError(dbError)) {
                return returnResult(false, 409, options.duplicateMessage || `This change would create duplicate ${listLabel.toLowerCase()}.`);
            }
            throw dbError;
        }
    } catch (error) {
        throw error;
    }
};

// Shared by setActiveStatusToTrue/False. Atomic, and never touches a
// soft-deleted document. options.set adds extra fields to the same update.
const changeActiveStatus = async (Model, idOrFilter, status, userId, vendorId = null, options = {}) => {
    try {
        const modelError = checkModel(Model);
        if (modelError) return modelError;
        if (status !== STATUS.ACTIVE && status !== STATUS.INACTIVE) {
            return returnResult(false, 400, 'Status must be active or inactive.');
        }

        const { label, key } = resolveLabels(options);
        // Deleted documents can never be re-activated through here.
        const { filter, error } = buildTargetFilter(idOrFilter, vendorId, { ...options, includeDeleted: false });
        if (error) return error;
        Object.assign(filter, audit.notDeleted());

        const updated = await applyQueryOptions(
            Model.findOneAndUpdate(
                filter,
                { $set: { ...(options.set || {}), ...audit.statusChangeAudit(status, userId) } },
                { returnDocument: 'after', runValidators: true }
            ),
            options
        );
        if (!updated) return returnResult(false, 404, options.notFoundMessage || `${label} not found`);
        return returnResult(true, 200, `${label} status updated successfully`, { [key]: updated });
    } catch (error) {
        throw error;
    }
};

// Status 'A'. e-commercev2 bugs fixed: could re-activate a soft-deleted
// document, didn't set updatedBy, and read-then-saved (not atomic).
const setActiveStatusToTrue = async (Model, idOrFilter, userId, vendorId = null, options = {}) => {
    try {
        return await changeActiveStatus(Model, idOrFilter, STATUS.ACTIVE, userId, vendorId, options);
    } catch (error) {
        throw error;
    }
};

// Status 'I'. e-commercev2 bug fixed additionally: it wrote
// `inactiveMarkedDate`, a field that doesn't exist (schema: inActiveMarkedDate).
const setActiveStatusToFalse = async (Model, idOrFilter, userId, vendorId = null, options = {}) => {
    try {
        return await changeActiveStatus(Model, idOrFilter, STATUS.INACTIVE, userId, vendorId, options);
    } catch (error) {
        throw error;
    }
};

// Soft delete: status 'D' + deletedBy/deletedDate. options.set adds extra
// fields to the same update. e-commercev2 bugs fixed: didn't record
// deletedDate/updatedBy and could "delete" an already-deleted document.
const softDelete = async (Model, idOrFilter, userId, vendorId = null, options = {}) => {
    try {
        const modelError = checkModel(Model);
        if (modelError) return modelError;

        const { label, key } = resolveLabels(options);
        const { filter, error } = buildTargetFilter(idOrFilter, vendorId, { ...options, includeDeleted: false });
        if (error) return error;
        Object.assign(filter, audit.notDeleted());

        const deleted = await applyQueryOptions(
            Model.findOneAndUpdate(
                filter,
                { $set: { ...(options.set || {}), ...audit.deleteAudit(userId) } },
                { returnDocument: 'after' }
            ),
            options
        );
        if (!deleted) return returnResult(false, 404, options.notFoundMessage || `${label} not found`);
        return returnResult(true, 200, `${label} deleted successfully`, { [key]: deleted });
    } catch (error) {
        throw error;
    }
};

// Permanently removes one document. e-commercev2 bug fixed: no vendor check,
// so any vendor could hard-delete another vendor's document by id.
const hardDelete = async (Model, idOrFilter, vendorId = null, options = {}) => {
    try {
        const modelError = checkModel(Model);
        if (modelError) return modelError;

        const { label } = resolveLabels(options);
        // Hard delete may also remove already soft-deleted documents.
        const { filter, error } = buildTargetFilter(idOrFilter, vendorId, { includeDeleted: true, ...options });
        if (error) return error;

        const deleted = await Model.findOneAndDelete(filter).lean();
        if (!deleted) return returnResult(false, 404, options.notFoundMessage || `${label} not found`);
        return returnResult(true, 200, `${label} permanently deleted`);
    } catch (error) {
        throw error;
    }
};

// Runs `operationFn(id)` once per id, best-effort: one id's failure is
// recorded and the loop continues. operationFn must resolve to a
// returnResult(). e-commercev2 bugs fixed: a duplicated id ran twice, and an
// unexpected exception aborted the batch half-way with no report of what
// had already been done - it is now logged and reported for that id.
const runBulkOperation = async (ids, operationFn) => {
    try {
        const results = [];
        let successCount = 0;
        let failureCount = 0;

        for (const id of uniqueIds(ids || [])) {
            let result;
            try {
                result = await operationFn(id);
            } catch (error) {
                logger.logWarning('Bulk operation failed for one id', { id: String(id), error });
                result = returnResult(false, 500, 'Unexpected error');
            }

            const isSuccess = !!result?.isSuccess;
            if (isSuccess) successCount++;
            else failureCount++;
            results.push({ id, isSuccess, message: result ? result.message : 'Unknown error' });
        }

        return { results, successCount, failureCount };
    } catch (error) {
        throw error;
    }
};

// Wraps runBulkOperation's outcome in a returnResult. Succeeds when at least
// one id succeeded; meta has the per-id results.
const bulkResult = (outcome, actionLabel, listLabel) => {
    try {
        const { successCount, failureCount } = outcome;
        const total = successCount + failureCount;
        const noun = listLabel.toLowerCase();
        if (successCount === 0) {
            return returnResult(false, 400, `None of the ${noun} could be ${actionLabel}.`, outcome);
        }
        const message = failureCount === 0
            ? `${successCount} ${noun} ${actionLabel} successfully`
            : `${successCount} of ${total} ${noun} ${actionLabel}; ${failureCount} failed`;
        return returnResult(true, 200, message, outcome);
    } catch (error) {
        throw error;
    }
};

// Deletes several documents by id (soft by default; options.hard = true for a
// permanent delete). Vendor-scoped like the single versions.
const deleteMany = async (Model, ids, userId, vendorId = null, options = {}) => {
    try {
        const modelError = checkModel(Model);
        if (modelError) return modelError;

        const idCheck = validateObjectId(Array.isArray(ids) ? ids : [ids]);
        if (!idCheck.valid) return returnResult(false, 400, idCheck.message, { invalidIds: idCheck.invalidIds || [] });

        const { listLabel } = resolveLabels(options);
        const outcome = await runBulkOperation(Array.isArray(ids) ? ids : [ids], (id) => (
            options.hard
                ? hardDelete(Model, id, vendorId, options)
                : softDelete(Model, id, userId, vendorId, options)
        ));
        return bulkResult(outcome, 'deleted', listLabel);
    } catch (error) {
        throw error;
    }
};

// The vendor's active default document (models with an `isDefault` field).
// e-commercev2 bug fixed: it queried `vendorID` and `isActive`, fields no
// model has, so it never found anything.
const getDefault = async (Model, vendorId, options = {}) => {
    try {
        return await getByID(Model, { isDefault: true }, vendorId, {
            notFoundMessage: 'No default document found.',
            ...options,
            filter: { status: STATUS.ACTIVE, ...(options.filter || {}) }
        });
    } catch (error) {
        throw error;
    }
};

// =============================================================================
// Precedence (display order)
//
// For any model whose documents are shown in an order the vendor chooses
// (announcements, banners...). The order is a whole number field (default
// `precedence`), 1 = shown first, always 1..N with no gaps and no
// duplicates among the non-deleted documents of a vendor. Inactive documents
// keep their number; only a delete closes the gap.
//
// Every helper shifts the other documents with ONE updateMany (no loop), so
// the model needs an index on { vendorId: 1, status: 1, <field>: 1 } (plus
// any `scope` fields after vendorId).
//
// Common options:
//   field  - the order field (default 'precedence')
//   scope  - extra conditions for models with several separate orders, e.g.
//            { placement: 'home' } - each scope is numbered 1..N on its own
//   notFoundMessage - message of the 404 when the document doesn't exist
// =============================================================================

const DEFAULT_PRECEDENCE_FIELD = 'precedence';

const precedenceField = (options = {}) => {
    try {
        return options.field || DEFAULT_PRECEDENCE_FIELD;
    } catch (error) {
        throw error;
    }
};

// The vendor's non-deleted documents within the scope.
const precedenceFilter = (vendorId, options = {}) => {
    try {
        return {
            ...(vendorId !== null && vendorId !== undefined ? { vendorId } : {}),
            ...(options.scope || {}),
            ...audit.notDeleted()
        };
    } catch (error) {
        throw error;
    }
};

// How many documents are ordered (= the highest number in use).
const countPrecedence = async (Model, vendorId, options = {}) => {
    try {
        return await Model.countDocuments(precedenceFilter(vendorId, options));
    } catch (error) {
        throw error;
    }
};

// Keeps a requested position inside 1..max, where max = count + 1 for a new
// document (it may go last) or count for an existing one. No number (null /
// undefined) = last.
const clampPrecedence = (requested, count, isNew) => {
    try {
        const max = Math.max(1, isNew ? count + 1 : count);
        const number = Number.parseInt(requested, 10);
        if (!Number.isInteger(number)) return max;
        return Math.min(Math.max(number, 1), max);
    } catch (error) {
        throw error;
    }
};

// What saving `precedence` would do, so the frontend can ask the user first:
//   id = null      -> a new document inserted at that position
//   id = <docId>   -> an existing document moved there
// meta = { precedence (after clamping), currentPrecedence (null for new),
//          isTaken, shiftCount (documents that will move by one) }
const previewPrecedence = async (Model, vendorId, id, precedence, options = {}) => {
    try {
        const field = precedenceField(options);
        const base = precedenceFilter(vendorId, options);

        const [current, count] = await Promise.all([
            id ? Model.findOne({ ...base, _id: id }).select(field).lean() : null,
            Model.countDocuments(base)
        ]);
        if (id && !current) return returnResult(false, 404, options.notFoundMessage || 'Document not found');

        const currentPrecedence = current ? current[field] : null;
        const target = clampPrecedence(precedence, count, !id);

        let shiftCount = 0;
        if (!id) {
            shiftCount = count - target + 1;
        } else if (target !== currentPrecedence) {
            shiftCount = Math.abs(target - currentPrecedence);
        }

        return returnResult(true, 200, 'Precedence checked', {
            precedence: target,
            currentPrecedence,
            isTaken: shiftCount > 0,
            shiftCount
        });
    } catch (error) {
        throw error;
    }
};

// Before creating a document at `precedence`: every document at that
// position or after it moves down by one. Returns the position to save the
// new document with (clamped to 1..count+1).
const makeRoomAtPrecedence = async (Model, vendorId, precedence, userId, options = {}) => {
    try {
        const field = precedenceField(options);
        const base = precedenceFilter(vendorId, options);
        const count = await Model.countDocuments(base);
        const target = clampPrecedence(precedence, count, true);

        if (target <= count) {
            await Model.updateMany(
                { ...base, [field]: { $gte: target } },
                { $inc: { [field]: 1 }, $set: audit.updateAudit(userId) }
            );
        }
        return target;
    } catch (error) {
        throw error;
    }
};

// Moves an existing document to `precedence`; the documents in between move
// by one to make room. meta = { precedence } (the position it ended at).
const moveToPrecedence = async (Model, vendorId, id, precedence, userId, options = {}) => {
    try {
        const field = precedenceField(options);
        const base = precedenceFilter(vendorId, options);

        const [current, count] = await Promise.all([
            Model.findOne({ ...base, _id: id }).select(field).lean(),
            Model.countDocuments(base)
        ]);
        if (!current) return returnResult(false, 404, options.notFoundMessage || 'Document not found');

        const from = current[field];
        const to = clampPrecedence(precedence, count, false);
        if (from === to) return returnResult(true, 200, 'Order unchanged', { precedence: to });

        // Moving up: the ones in between go down by one. Moving down: up by one.
        const between = to < from ? { $gte: to, $lt: from } : { $gt: from, $lte: to };
        await Model.updateMany(
            { ...base, _id: { $ne: current._id }, [field]: between },
            { $inc: { [field]: to < from ? 1 : -1 }, $set: audit.updateAudit(userId) }
        );
        await Model.updateOne({ _id: current._id }, { $set: { [field]: to, ...audit.updateAudit(userId) } });

        return returnResult(true, 200, 'Order updated', { precedence: to });
    } catch (error) {
        throw error;
    }
};

// After a document at `precedence` was deleted: every document after it
// moves up by one, so the numbers stay 1..N.
const closePrecedenceGap = async (Model, vendorId, precedence, userId, options = {}) => {
    try {
        const field = precedenceField(options);
        if (!Number.isInteger(precedence)) return;
        await Model.updateMany(
            { ...precedenceFilter(vendorId, options), [field]: { $gt: precedence } },
            { $inc: { [field]: -1 }, $set: audit.updateAudit(userId) }
        );
    } catch (error) {
        throw error;
    }
};

module.exports = {
    // Responses
    sendSuccess,
    sendError,
    sendAccessDenied,
    returnResult,
    sendResult,
    // Validation
    isValidObjectId,
    validateObjectId,
    validateModelExists,
    isDuplicateKeyError,
    escapeRegex,
    // Encoding / encryption
    encodeId,
    decodeId,
    tryDecodeId,
    encryptSecret,
    decryptSecret,
    // Feature switches
    checkFeatureOnOrOff,
    // Database
    getAll,
    getByID,
    checkWhetherDocumentExists,
    checkVendorExists,
    updateById,
    updateMany,
    setActiveStatusToTrue,
    setActiveStatusToFalse,
    softDelete,
    hardDelete,
    deleteMany,
    runBulkOperation,
    getDefault,
    // Pagination
    resolvePagination,
    // Precedence (display order)
    countPrecedence,
    clampPrecedence,
    previewPrecedence,
    makeRoomAtPrecedence,
    moveToPrecedence,
    closePrecedenceGap
};
