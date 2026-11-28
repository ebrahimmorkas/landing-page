const cloudinary = require('cloudinary').v2;
const { MEDIA_TYPES, DISK_UPLOAD } = require('../../constants/mediaConstants');

// Cloudinary adapter. The account is passed on every call (never configured
// process-wide), so each vendor's files go to their own account.
//   upload(source, { folder, fileName, mimeType, mediaType }, credentials) -> { url, key }
//     source = { buffer } (images) or { path, size } (a temporary file)
//   delete(key, credentials, { mediaType })
// key = the Cloudinary public_id.
//
// Cloudinary keeps images, videos and other files apart ("resource types");
// files (pdf, docx...) are 'raw' and keep their extension in the public_id.
// Raw files can't be given a download name, so they download with their
// random name.

const RESOURCE_TYPES = Object.freeze({
    [MEDIA_TYPES.IMAGE]: 'image',
    [MEDIA_TYPES.VIDEO]: 'video',
    [MEDIA_TYPES.FILE]: 'raw'
});

const getResourceType = (mediaType) => {
    try {
        const resourceType = RESOURCE_TYPES[mediaType];
        if (!resourceType) throw new Error(`Unsupported media type for Cloudinary: ${mediaType}`);
        return resourceType;
    } catch (error) {
        throw error;
    }
};

const accountOptions = (credentials) => {
    try {
        return {
            cloud_name: credentials.cloudName,
            api_key: credentials.apiKey,
            api_secret: credentials.apiSecret
        };
    } catch (error) {
        throw error;
    }
};

// Cloudinary serves each browser its best format and quality from the same
// stored image/video when f_auto,q_auto is in the URL (nothing is converted
// on this server). Raw files are served as stored.
const withAutoDelivery = (secureUrl, resourceType) => {
    try {
        if (resourceType === 'raw') return secureUrl;
        return secureUrl.replace(`/${resourceType}/upload/`, `/${resourceType}/upload/f_auto,q_auto/`);
    } catch (error) {
        throw error;
    }
};

const uploadBuffer = (buffer, options) => {
    try {
        return new Promise((resolve, reject) => {
            const stream = cloudinary.uploader.upload_stream(options, (error, uploaded) => {
                if (error) reject(error);
                else resolve(uploaded);
            });
            stream.end(buffer);
        });
    } catch (error) {
        throw error;
    }
};

// Streams the file from disk in chunks, so a large video never sits in RAM
// (only one chunk at a time).
const uploadFromDisk = (filePath, options) => {
    try {
        return new Promise((resolve, reject) => {
            cloudinary.uploader.upload_large(filePath, {
                ...options,
                chunk_size: DISK_UPLOAD.CLOUDINARY_CHUNK_BYTES
            }, (error, uploaded) => {
                if (error) reject(error);
                else resolve(uploaded);
            });
        });
    } catch (error) {
        throw error;
    }
};

const upload = async (source, meta, credentials) => {
    try {
        const resourceType = getResourceType(meta.mediaType);
        const options = {
            ...accountOptions(credentials),
            resource_type: resourceType,
            folder: meta.folder,
            // Raw files need their extension in the public_id; images and
            // videos get it from their format.
            public_id: resourceType === 'raw' ? meta.fileName : meta.fileName.replace(/\.[^.]+$/, ''),
            overwrite: false,
            unique_filename: false
        };
        const result = source.buffer
            ? await uploadBuffer(source.buffer, options)
            : await uploadFromDisk(source.path, options);

        if (!result?.public_id || !result?.secure_url) {
            throw new Error('Cloudinary upload did not return a public_id.');
        }
        return { url: withAutoDelivery(result.secure_url, resourceType), key: result.public_id };
    } catch (error) {
        throw error;
    }
};

// A file that is already gone counts as deleted.
const deleteFile = async (key, credentials, { mediaType }) => {
    try {
        const result = await cloudinary.uploader.destroy(key, {
            ...accountOptions(credentials),
            resource_type: getResourceType(mediaType),
            invalidate: true
        });
        if (result?.result !== 'ok' && result?.result !== 'not found') {
            throw new Error(`Cloudinary could not delete the file: ${result?.result}`);
        }
    } catch (error) {
        throw error;
    }
};

module.exports = {
    upload,
    delete: deleteFile
};
