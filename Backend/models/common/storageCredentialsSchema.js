const mongoose = require('mongoose');
const { CREDENTIAL_PROVIDERS, PROVIDER_CREDENTIAL_FIELDS } = require('../../constants/storageConstants');

// A vendor's own storage accounts, one per provider, shared by images, videos
// and files (CompanyMaster.imageService / videoService / fileService may each
// name a different provider). Switching provider never loses an account.
// Secret fields (PROVIDER_CREDENTIAL_FIELDS[provider].encrypted) are stored
// encrypted with common.encryptSecret and only decrypted in
// services/storageCredentialsService.js. Written only by
// scripts/manageVendorStorageCredentials.js.
const buildAccountSchema = (provider) => {
    try {
        const { required, optional } = PROVIDER_CREDENTIAL_FIELDS[provider];
        const fields = Object.fromEntries(
            [...required, ...optional].map((field) => [field, { type: String, trim: true, default: null }])
        );
        return new mongoose.Schema(fields, { _id: false });
    } catch (error) {
        throw error;
    }
};

const storageCredentialsSchema = new mongoose.Schema(
    Object.fromEntries(CREDENTIAL_PROVIDERS.map((provider) => [
        provider,
        { type: buildAccountSchema(provider), default: undefined }
    ])),
    { _id: false }
);

module.exports = { storageCredentialsSchema };
