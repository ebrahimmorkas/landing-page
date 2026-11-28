// Where uploaded files are stored. The provider is chosen per vendor
// (CompanyMaster.<type>Service) or for every vendor (WebsiteMaster.main<Type>Service
// + enforceMain<Type>Service) - see services/storageCredentialsService.js.
const STORAGE_PROVIDERS = Object.freeze({
    CLOUDINARY: 'cloudinary',
    AWS: 'aws',
    R2: 'r2',
    IMAGEKIT: 'imagekit',
    LOCAL: 'local'
});

const STORAGE_PROVIDER_VALUES = Object.freeze(Object.values(STORAGE_PROVIDERS));

// Providers that need an account. 'local' is this server's own disk.
const CREDENTIAL_PROVIDERS = Object.freeze([
    STORAGE_PROVIDERS.CLOUDINARY,
    STORAGE_PROVIDERS.AWS,
    STORAGE_PROVIDERS.R2,
    STORAGE_PROVIDERS.IMAGEKIT
]);

// Per provider: the fields a complete account needs, the optional ones, and
// which are encrypted at rest (common.encryptSecret). The others are not
// secret - they appear in every public file URL - and stay readable so an
// image can be matched to the account that holds it (storageAccount).
const PROVIDER_CREDENTIAL_FIELDS = Object.freeze({
    [STORAGE_PROVIDERS.CLOUDINARY]: {
        required: ['cloudName', 'apiKey', 'apiSecret'],
        optional: [],
        encrypted: ['apiKey', 'apiSecret']
    },
    [STORAGE_PROVIDERS.AWS]: {
        required: ['accessKeyId', 'secretAccessKey', 'region', 'bucket'],
        optional: [],
        encrypted: ['accessKeyId', 'secretAccessKey']
    },
    [STORAGE_PROVIDERS.R2]: {
        required: ['accountId', 'accessKeyId', 'secretAccessKey', 'bucket', 'publicUrl'],
        // Defaults to https://<accountId>.r2.cloudflarestorage.com.
        optional: ['endpoint'],
        encrypted: ['accessKeyId', 'secretAccessKey']
    },
    // Server-side uploads need only the private key (the public key is for
    // browser uploads, which this app doesn't do).
    [STORAGE_PROVIDERS.IMAGEKIT]: {
        required: ['urlEndpoint', 'privateKey'],
        optional: [],
        encrypted: ['privateKey']
    }
});

// Names shown in messages.
const PROVIDER_LABELS = Object.freeze({
    [STORAGE_PROVIDERS.CLOUDINARY]: 'Cloudinary',
    [STORAGE_PROVIDERS.AWS]: 'Amazon S3',
    [STORAGE_PROVIDERS.R2]: 'Cloudflare R2',
    [STORAGE_PROVIDERS.IMAGEKIT]: 'ImageKit',
    [STORAGE_PROVIDERS.LOCAL]: 'Local storage'
});

// Whose account an upload goes to.
//   VENDOR   - the vendor's own account (CompanyMaster.storageCredentials)
//   PLATFORM - the platform owner's account (.env, config/storageConfig.js)
const CREDENTIAL_SOURCES = Object.freeze({
    VENDOR: 'vendor',
    PLATFORM: 'platform'
});

// Long browser/CDN cache: file names are random and never reused, so a
// stored file never changes.
const STORED_FILE_CACHE_CONTROL = 'public, max-age=31536000, immutable';

module.exports = {
    STORAGE_PROVIDERS,
    STORAGE_PROVIDER_VALUES,
    CREDENTIAL_PROVIDERS,
    PROVIDER_CREDENTIAL_FIELDS,
    PROVIDER_LABELS,
    CREDENTIAL_SOURCES,
    STORED_FILE_CACHE_CONTROL
};
