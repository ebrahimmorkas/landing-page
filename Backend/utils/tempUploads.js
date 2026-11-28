const fs = require('fs/promises');
const path = require('path');
const logger = require('./logger');
const { tempUploadPath } = require('../config/storageConfig');
const { DISK_UPLOAD } = require('../constants/mediaConstants');

// The temporary folder videos and files are streamed to while they are
// checked and sent to the provider (config/storageConfig.js tempUploadPath).
// Every temporary file is removed when its request ends (middlewares/mediaUpload.js);
// sweepStaleTempFiles cleans up after a crash.

// Creates the folder (startup and before each disk upload - cheap when it exists).
const ensureTempDir = async () => {
    try {
        await fs.mkdir(tempUploadPath, { recursive: true });
        return tempUploadPath;
    } catch (error) {
        throw error;
    }
};

// Never throws: a file that can't be removed is only logged.
const removeTempFile = async (filePath) => {
    try {
        if (!filePath) return;
        await fs.unlink(filePath);
    } catch (error) {
        if (error.code !== 'ENOENT') {
            logger.logWarning('Could not remove a temporary upload file', { filePath, error });
        }
    }
};

// Removes files older than DISK_UPLOAD.STALE_AFTER_MS (left behind only if
// the process stopped mid-upload). Run once at startup. Never throws.
const sweepStaleTempFiles = async () => {
    try {
        await ensureTempDir();
        const cutoff = Date.now() - DISK_UPLOAD.STALE_AFTER_MS;
        const directory = await fs.opendir(tempUploadPath);
        let removed = 0;
        for await (const entry of directory) {
            if (!entry.isFile()) continue;
            const filePath = path.join(tempUploadPath, entry.name);
            const stats = await fs.stat(filePath).catch(() => null);
            if (stats && stats.mtimeMs < cutoff) {
                await removeTempFile(filePath);
                removed += 1;
            }
        }
        if (removed > 0) logger.logInfo('Removed stale temporary upload files', { removed });
    } catch (error) {
        logger.logWarning('Could not clean the temporary upload folder', { tempUploadPath, error });
    }
};

module.exports = {
    ensureTempDir,
    removeTempFile,
    sweepStaleTempFiles
};
