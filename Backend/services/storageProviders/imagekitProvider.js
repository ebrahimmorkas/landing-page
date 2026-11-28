const fs = require('fs');
const ImageKit = require('@imagekit/nodejs');

// ImageKit adapter. The account is passed on every call. ImageKit stores
// images, videos and other files the same way.
//   upload(source, { folder, fileName, mimeType }, credentials) -> { url, key }
//     source = { buffer } (images) or { path, size } (a temporary file, streamed)
//   delete(key, credentials)
// key = the ImageKit fileId (ImageKit deletes by fileId only).
// Image/video optimisation is ImageKit's own account setting (on by default).
// Files download with their random name.
//
// The SDK silently falls back to process.env values for options it isn't
// given, which would send a vendor's file to the platform's account - so the
// private key and API address are always passed explicitly.
const API_BASE_URL = 'https://api.imagekit.io';

const createClient = (credentials) => {
    try {
        if (!credentials?.privateKey || !credentials?.urlEndpoint) {
            throw new Error('ImageKit credentials are incomplete (urlEndpoint and privateKey are required).');
        }
        // An upload retried after a timeout could store the file twice.
        return new ImageKit({ privateKey: credentials.privateKey, baseURL: API_BASE_URL, maxRetries: 0 });
    } catch (error) {
        throw error;
    }
};

// The URL is built from the account's own urlEndpoint (which may be a custom
// domain); the response always uses the default ik.imagekit.io address.
const buildPublicUrl = (credentials, filePath) => {
    try {
        return `${String(credentials.urlEndpoint).replace(/\/+$/, '')}/${String(filePath).replace(/^\/+/, '')}`;
    } catch (error) {
        throw error;
    }
};

// A disk file is wrapped in a disk-backed File (fs.openAsBlob), so it is
// streamed while it is sent - ImageKit.toFile would read a stream into RAM.
const buildFile = async (source, meta) => {
    try {
        if (source.buffer) {
            return await ImageKit.toFile(source.buffer, meta.fileName, { type: meta.mimeType });
        }
        const blob = await fs.openAsBlob(source.path, { type: meta.mimeType });
        return new File([blob], meta.fileName, { type: meta.mimeType });
    } catch (error) {
        throw error;
    }
};

const upload = async (source, meta, credentials) => {
    try {
        const client = createClient(credentials);
        const file = await buildFile(source, meta);
        const result = await client.files.upload({
            file,
            fileName: meta.fileName,
            folder: `/${meta.folder}`,
            // Our names are already random.
            useUniqueFileName: false
        });
        if (!result?.fileId || !result?.filePath) {
            throw new Error('ImageKit upload did not return a fileId.');
        }
        return { url: buildPublicUrl(credentials, result.filePath), key: result.fileId };
    } catch (error) {
        throw error;
    }
};

// A file that is already gone counts as deleted.
const deleteFile = async (key, credentials) => {
    try {
        const client = createClient(credentials);
        try {
            await client.files.delete(key);
        } catch (deleteError) {
            if (deleteError instanceof ImageKit.NotFoundError) return;
            throw deleteError;
        }
    } catch (error) {
        throw error;
    }
};

module.exports = {
    upload,
    delete: deleteFile
};
