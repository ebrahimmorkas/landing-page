const crypto = require('crypto');
const multer = require('multer');
const mediaService = require('../services/mediaService');
const logger = require('../utils/logger');
const common = require('../utils/common');
const { ensureTempDir, removeTempFile } = require('../utils/tempUploads');
const { MEDIA_TYPE_CONFIG, DISK_UPLOAD } = require('../constants/mediaConstants');

// Reads ONE upload from a multipart request (field "image", "video" or
// "file"), stopping as soon as it passes this vendor/module's size limit.
//   images         - into RAM (small; sharp needs the bytes)
//   videos / files - streamed to a temporary file, removed when the request
//                    ends (whatever happens). At most DISK_UPLOAD.MAX_ACTIVE
//                    run at once, which bounds the disk used; beyond that 503.
// The browser's claimed type (file.mimetype) is ignored - mediaService reads
// the real format from the file's bytes.
// Runs after validate(params) - the limit depends on the type and module in the URL.

let activeDiskUploads = 0;

const sendMulterError = (res, error, config, maxSizeMB) => {
    try {
        const typeLabel = config.label.toLowerCase();
        if (error.code === 'LIMIT_FILE_SIZE') {
            return common.sendError(res, 400, `The ${typeLabel} must be ${maxSizeMB} MB or smaller.`);
        }
        if (error.code === 'LIMIT_UNEXPECTED_FILE' || error.code === 'LIMIT_FILE_COUNT') {
            return common.sendError(res, 400, `Send exactly one ${typeLabel}, in the "${config.uploadField}" field.`);
        }
        if (error.code === 'LIMIT_FIELD_COUNT' || error.code === 'LIMIT_PART_COUNT') {
            return common.sendError(res, 400, `Send only the ${typeLabel}, in the "${config.uploadField}" field.`);
        }
        return common.sendError(res, 400, 'The upload could not be read. Please try again.');
    } catch (err) {
        throw err;
    }
};

// Random names: nothing from the request reaches the file system.
const diskStorage = multer.diskStorage({
    destination: (req, file, callback) => {
        try {
            ensureTempDir().then((dir) => callback(null, dir), callback);
        } catch (error) {
            callback(error);
        }
    },
    filename: (req, file, callback) => {
        try {
            callback(null, `${crypto.randomBytes(16).toString('hex')}.upload`);
        } catch (error) {
            callback(error);
        }
    }
});

// Frees the disk slot and removes the temporary file once the response is
// sent or the connection drops. Runs once.
const releaseOnClose = (req, res) => {
    try {
        res.once('close', () => {
            try {
                activeDiskUploads -= 1;
                removeTempFile(req.file?.path);
            } catch (error) {
                logger.logWarning('Could not clean up after a disk upload', { vendorId: req.vendorId, error });
            }
        });
    } catch (error) {
        throw error;
    }
};

const mediaUpload = (req, res, next) => {
    try {
        const { mediaType, module: moduleKey } = req.params;
        const config = MEDIA_TYPE_CONFIG[mediaType];
        const { maxSizeMB, maxSizeBytes } = mediaService.resolveMediaLimits(
            mediaType, moduleKey, req.websiteMasterData, req.companyMasterData
        );

        const isDisk = config.storage === 'disk';
        if (isDisk) {
            if (activeDiskUploads >= DISK_UPLOAD.MAX_ACTIVE) {
                return common.sendError(res, 503, 'The server is busy with other uploads. Please try again in a moment.');
            }
            activeDiskUploads += 1;
            releaseOnClose(req, res);
        }

        const upload = multer({
            storage: isDisk ? diskStorage : multer.memoryStorage(),
            limits: {
                fileSize: maxSizeBytes,
                files: 1,
                // No text fields are expected.
                fields: 0,
                parts: 1
            }
        }).single(config.uploadField);

        upload(req, res, (error) => {
            try {
                if (error instanceof multer.MulterError) return sendMulterError(res, error, config, maxSizeMB);
                if (error) {
                    return logger.logException('Exception in mediaUpload middleware', { vendorId: req.vendorId, error });
                }
                next();
            } catch (callbackError) {
                logger.logException('Exception in mediaUpload middleware', { vendorId: req.vendorId, error: callbackError });
            }
        });
    } catch (error) {
        logger.logException('Exception in mediaUpload middleware', { vendorId: req.vendorId, error });
    }
};

module.exports = mediaUpload;
