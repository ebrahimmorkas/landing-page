const fs = require('fs');
const { S3Client, PutObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const { STORAGE_PROVIDERS, STORED_FILE_CACHE_CONTROL } = require('../../constants/storageConstants');

// Amazon S3 and Cloudflare R2 adapters - the same API, only the client and
// the public URL differ. The account is passed on every call; a client is
// built for the call and destroyed afterwards.
//   upload(source, { folder, fileName, mimeType, contentDisposition }, credentials) -> { url, key }
//     source = { buffer } (images) or { path, size } (a temporary file,
//     streamed - never read into RAM)
//   delete(key, credentials)
// key = the object key (<folder>/<fileName>).
// contentDisposition (files only) makes a download save under the original
// file name, although the URL only has the random name.

const createClient = (provider, credentials) => {
    try {
        const auth = {
            accessKeyId: credentials.accessKeyId,
            secretAccessKey: credentials.secretAccessKey
        };
        if (provider === STORAGE_PROVIDERS.R2) {
            return new S3Client({
                region: 'auto',
                endpoint: credentials.endpoint || `https://${credentials.accountId}.r2.cloudflarestorage.com`,
                credentials: auth
            });
        }
        return new S3Client({ region: credentials.region, credentials: auth });
    } catch (error) {
        throw error;
    }
};

const buildPublicUrl = (provider, credentials, key) => {
    try {
        if (provider === STORAGE_PROVIDERS.R2) {
            return `${String(credentials.publicUrl).replace(/\/+$/, '')}/${key}`;
        }
        return `https://${credentials.bucket}.s3.${credentials.region}.amazonaws.com/${key}`;
    } catch (error) {
        throw error;
    }
};

// A stream needs its exact length (PutObject can't guess it).
const buildBody = (source) => {
    try {
        if (source.buffer) return { Body: source.buffer };
        return { Body: fs.createReadStream(source.path), ContentLength: source.size };
    } catch (error) {
        throw error;
    }
};

const createS3Provider = (provider) => {
    try {
        const upload = async (source, meta, credentials) => {
            const client = createClient(provider, credentials);
            const body = buildBody(source);
            try {
                const key = `${meta.folder}/${meta.fileName}`;
                await client.send(new PutObjectCommand({
                    Bucket: credentials.bucket,
                    Key: key,
                    ...body,
                    ContentType: meta.mimeType,
                    CacheControl: STORED_FILE_CACHE_CONTROL,
                    ...(meta.contentDisposition ? { ContentDisposition: meta.contentDisposition } : {})
                }));
                return { url: buildPublicUrl(provider, credentials, key), key };
            } catch (error) {
                throw error;
            } finally {
                // Closes the file if the upload stopped part-way.
                if (body.Body && typeof body.Body.destroy === 'function') body.Body.destroy();
                client.destroy();
            }
        };

        // S3/R2 treat deleting a missing object as success.
        const deleteFile = async (key, credentials) => {
            const client = createClient(provider, credentials);
            try {
                await client.send(new DeleteObjectCommand({ Bucket: credentials.bucket, Key: key }));
            } catch (error) {
                throw error;
            } finally {
                client.destroy();
            }
        };

        return { upload, delete: deleteFile };
    } catch (error) {
        throw error;
    }
};

module.exports = { createS3Provider };
