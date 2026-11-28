const cloudinaryProvider = require('./cloudinaryProvider');
const imagekitProvider = require('./imagekitProvider');
const localProvider = require('./localProvider');
const { createS3Provider } = require('./s3Provider');
const { STORAGE_PROVIDERS } = require('../../constants/storageConstants');

// Every adapter has the same two functions:
//   upload(source, meta, credentials) -> Promise<{ url, key }>
//     source = { buffer } (images, in RAM) or { path, size } (a temporary
//              file on disk - videos and files; streamed, never read whole)
//     meta   = { folder, fileName, mimeType, mediaType, contentDisposition? }
//   delete(key, credentials, { mediaType }) -> Promise<void>
//     (a missing file counts as deleted)
// credentials always come from storageCredentialsService - adapters never
// read .env themselves. Adding a provider = one new adapter + one line here
// + its fields in constants/storageConstants.js.
const providers = {
    [STORAGE_PROVIDERS.CLOUDINARY]: cloudinaryProvider,
    [STORAGE_PROVIDERS.AWS]: createS3Provider(STORAGE_PROVIDERS.AWS),
    [STORAGE_PROVIDERS.R2]: createS3Provider(STORAGE_PROVIDERS.R2),
    [STORAGE_PROVIDERS.IMAGEKIT]: imagekitProvider,
    [STORAGE_PROVIDERS.LOCAL]: localProvider
};

const getProvider = (providerName) => {
    try {
        const provider = providers[providerName];
        if (!provider) {
            throw new Error(`Unsupported storage provider: ${providerName}`);
        }
        return provider;
    } catch (error) {
        throw error;
    }
};

module.exports = { getProvider };
