const Joi = require('joi');
const { STORAGE_PROVIDERS } = require('../../constants/storageConstants');

// Validates the JSON file read by scripts/manageVendorStorageCredentials.js
// (a vendor's own provider accounts). Platform-owner only - there is no API
// route for it.

const httpsUrl = Joi.string().trim().uri({ scheme: ['https'] }).max(500);
const secret = Joi.string().trim().min(8).max(200);
// S3 / R2 bucket naming rules: 3-63 chars, lowercase letters, digits, dots, hyphens.
const bucket = Joi.string().trim().pattern(/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/)
    .message('Bucket must be 3-63 lowercase letters, digits, dots or hyphens').label('Bucket');

const cloudinarySchema = Joi.object({
    cloudName: Joi.string().trim().pattern(/^[a-zA-Z0-9_-]{1,100}$/)
        .message('Cloud name may contain only letters, digits, _ and -').required().label('Cloud name'),
    apiKey: Joi.string().trim().pattern(/^[0-9]{6,30}$/)
        .message('API key must be 6-30 digits').required().label('API key'),
    apiSecret: secret.required().label('API secret')
});

const awsSchema = Joi.object({
    accessKeyId: Joi.string().trim().pattern(/^[A-Z0-9]{16,128}$/)
        .message('Access key id must be 16-128 capital letters or digits').required().label('Access key id'),
    secretAccessKey: secret.required().label('Secret access key'),
    region: Joi.string().trim().pattern(/^[a-z]{2}(-gov)?-[a-z]+-[0-9]$/)
        .message('Region must look like us-east-1').required().label('Region'),
    bucket: bucket.required()
});

const r2Schema = Joi.object({
    accountId: Joi.string().trim().hex().length(32).required().label('Account id'),
    accessKeyId: Joi.string().trim().min(16).max(128).required().label('Access key id'),
    secretAccessKey: secret.required().label('Secret access key'),
    bucket: bucket.required(),
    publicUrl: httpsUrl.required().label('Public URL'),
    endpoint: httpsUrl.allow(null, '').label('Endpoint')
});

const imagekitSchema = Joi.object({
    urlEndpoint: httpsUrl.required().label('URL endpoint'),
    privateKey: Joi.string().trim().pattern(/^private_[A-Za-z0-9+/=_-]{8,200}$/)
        .message('Private key must start with private_').required().label('Private key')
});

// { "<provider>": { ...fields } } - at least one provider.
const storageCredentialsFileSchema = Joi.object({
    [STORAGE_PROVIDERS.CLOUDINARY]: cloudinarySchema.label('Cloudinary'),
    [STORAGE_PROVIDERS.AWS]: awsSchema.label('Amazon S3'),
    [STORAGE_PROVIDERS.R2]: r2Schema.label('Cloudflare R2'),
    [STORAGE_PROVIDERS.IMAGEKIT]: imagekitSchema.label('ImageKit')
}).min(1).required().label('Storage credentials');

module.exports = {
    storageCredentialsFileSchema
};
