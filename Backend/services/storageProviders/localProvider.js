const fs = require('fs/promises');
const path = require('path');

// Local disk adapter: files are written under config/storageConfig.js
// local.basePath and served by server.js. There is no account; credentials
// = { basePath, publicUrl } from storageCredentialsService.
//   upload(source, { folder, fileName, mimeType }, credentials) -> { url, key }
//     source = { buffer } (images) or { path, size } (a temporary file, copied)
//   delete(key, credentials)
// key = the path under basePath (<folder>/<fileName>), always with '/'.
// Files download with their random name.

// Resolves a key inside basePath, refusing anything that would escape it.
const resolveInsideBase = (basePath, key) => {
    try {
        const fullPath = path.resolve(basePath, key);
        if (!fullPath.startsWith(basePath + path.sep)) {
            throw new Error('Local storage key points outside the storage folder.');
        }
        return fullPath;
    } catch (error) {
        throw error;
    }
};

const upload = async (source, meta, credentials) => {
    try {
        if (!credentials?.publicUrl) {
            throw new Error('LOCAL_STORAGE_PUBLIC_URL is not set.');
        }
        const key = `${meta.folder}/${meta.fileName}`;
        const fullPath = resolveInsideBase(credentials.basePath, key);
        await fs.mkdir(path.dirname(fullPath), { recursive: true });
        if (source.buffer) {
            // 'wx' = never overwrite an existing file.
            await fs.writeFile(fullPath, source.buffer, { flag: 'wx' });
        } else {
            // A copy, not a rename: the temporary folder may be on another
            // drive. COPYFILE_EXCL = never overwrite. The temporary file is
            // removed by the upload middleware.
            await fs.copyFile(source.path, fullPath, fs.constants.COPYFILE_EXCL);
        }
        return { url: `${credentials.publicUrl}/${key}`, key };
    } catch (error) {
        throw error;
    }
};

// A file that is already gone counts as deleted.
const deleteFile = async (key, credentials) => {
    try {
        try {
            await fs.unlink(resolveInsideBase(credentials.basePath, key));
        } catch (unlinkError) {
            if (unlinkError.code === 'ENOENT') return;
            throw unlinkError;
        }
    } catch (error) {
        throw error;
    }
};

module.exports = {
    upload,
    delete: deleteFile
};
