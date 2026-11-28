const os = require('os');
const path = require('path');

// The PLATFORM owner's own storage accounts, read from .env. Used only when
// the provider in use is WebsiteMaster.main<Type>Service (enforced, or the
// vendor has no <type>Service of their own). A vendor's own account lives in
// CompanyMaster.storageCredentials instead - see
// services/storageCredentialsService.js.
//
// Field names match constants/storageConstants.js PROVIDER_CREDENTIAL_FIELDS.
const platformAccounts = {
    cloudinary: {
        cloudName: process.env.CLOUDINARY_CLOUD_NAME,
        apiKey: process.env.CLOUDINARY_API_KEY,
        apiSecret: process.env.CLOUDINARY_API_SECRET
    },
    aws: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
        region: process.env.AWS_REGION,
        bucket: process.env.AWS_S3_BUCKET
    },
    r2: {
        accountId: process.env.R2_ACCOUNT_ID,
        accessKeyId: process.env.R2_ACCESS_KEY_ID,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
        bucket: process.env.R2_BUCKET,
        publicUrl: process.env.R2_PUBLIC_URL,
        endpoint: process.env.R2_ENDPOINT
    },
    imagekit: {
        urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT,
        privateKey: process.env.IMAGEKIT_PRIVATE_KEY
    }
};

// Local storage: files are written under LOCAL_STORAGE_PATH (relative to the
// Backend folder unless absolute) and served by server.js at
// LOCAL_STORAGE_ROUTE. LOCAL_STORAGE_PUBLIC_URL is the full public address of
// that route (required in production); in development it defaults to this
// server's own address.
const LOCAL_STORAGE_ROUTE = '/uploads';

const local = {
    route: LOCAL_STORAGE_ROUTE,
    basePath: path.resolve(__dirname, '..', process.env.LOCAL_STORAGE_PATH || 'uploads'),
    publicUrl: (process.env.LOCAL_STORAGE_PUBLIC_URL
        || (process.env.NODE_ENV === 'production' ? '' : `http://localhost:${process.env.PORT || 5000}${LOCAL_STORAGE_ROUTE}`)
    ).replace(/\/+$/, '')
};

// Videos and files are streamed to a temporary file while they are checked
// and sent to the provider, then the file is removed. UPLOAD_TEMP_PATH
// (relative to the Backend folder unless absolute) defaults to a folder in
// the operating system's temp directory. It needs room for DISK_UPLOAD.MAX_ACTIVE
// uploads of the largest allowed size.
const tempUploadPath = process.env.UPLOAD_TEMP_PATH
    ? path.resolve(__dirname, '..', process.env.UPLOAD_TEMP_PATH)
    : path.join(os.tmpdir(), 'landing-page-uploads');

module.exports = {
    platformAccounts,
    local,
    tempUploadPath
};
