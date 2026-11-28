const CompanyMaster = require('../models/CompanyMaster');
const storageConfig = require('../config/storageConfig');
const logger = require('../utils/logger');
const common = require('../utils/common');
const audit = require('../utils/audit');
const {
    STORAGE_PROVIDERS,
    CREDENTIAL_PROVIDERS,
    PROVIDER_CREDENTIAL_FIELDS,
    PROVIDER_LABELS,
    CREDENTIAL_SOURCES
} = require('../constants/storageConstants');
const { MEDIA_TYPE_CONFIG } = require('../constants/mediaConstants');

// Decides WHICH provider an upload uses and WHOSE account, separately for
// each media type (image / video / file), e.g. for videos:
//   1. WebsiteMaster.enforceMainVideoService = true -> mainVideoService, platform account (.env)
//   2. CompanyMaster.videoService set               -> that provider, the vendor's OWN account
//   3. otherwise                                    -> mainVideoService, platform account (.env)
// A vendor whose own account isn't saved gets a clear 400 - never a silent
// fallback to someone else's account. 'local' has no account. The vendor's
// accounts (CompanyMaster.storageCredentials) are shared by the three types.
//
// Credentials are read from MongoDB only here, only when needed (upload /
// delete) - they are never cached in Redis.

const getProviderLabel = (provider) => {
    try {
        return PROVIDER_LABELS[provider] || provider;
    } catch (error) {
        throw error;
    }
};

const isFilled = (value) => {
    try {
        return typeof value === 'string' && value.trim() !== '';
    } catch (error) {
        throw error;
    }
};

// Every required field present (plain values).
const isAccountComplete = (provider, credentials) => {
    try {
        const fields = PROVIDER_CREDENTIAL_FIELDS[provider];
        return !!fields && !!credentials && fields.required.every((field) => isFilled(credentials[field]));
    } catch (error) {
        throw error;
    }
};

// Identifies an account without any secret, e.g. "cloudinary:mycloud". Saved
// on every MediaAsset so a delete uses the account that really holds the file.
const buildStorageAccountId = (provider, credentials) => {
    try {
        switch (provider) {
            case STORAGE_PROVIDERS.CLOUDINARY:
                return `cloudinary:${credentials.cloudName}`;
            case STORAGE_PROVIDERS.AWS:
                return `aws:${credentials.region}:${credentials.bucket}`;
            case STORAGE_PROVIDERS.R2:
                return `r2:${credentials.accountId}:${credentials.bucket}`;
            case STORAGE_PROVIDERS.IMAGEKIT:
                return `imagekit:${String(credentials.urlEndpoint).replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
            case STORAGE_PROVIDERS.LOCAL:
                return STORAGE_PROVIDERS.LOCAL;
            default:
                throw new Error(`Unsupported storage provider: ${provider}`);
        }
    } catch (error) {
        throw error;
    }
};

const getLocalCredentials = () => {
    try {
        return { basePath: storageConfig.local.basePath, publicUrl: storageConfig.local.publicUrl };
    } catch (error) {
        throw error;
    }
};

// The platform's .env account, or null when it isn't fully set.
const getPlatformAccount = (provider) => {
    try {
        const credentials = storageConfig.platformAccounts[provider];
        return isAccountComplete(provider, credentials) ? credentials : null;
    } catch (error) {
        throw error;
    }
};

// Plain values -> what is saved in MongoDB (secret fields encrypted).
// Used by scripts/manageVendorStorageCredentials.js.
const encryptAccount = (provider, plainCredentials) => {
    try {
        const { required, optional, encrypted } = PROVIDER_CREDENTIAL_FIELDS[provider];
        const stored = {};
        for (const field of [...required, ...optional]) {
            const value = isFilled(plainCredentials[field]) ? plainCredentials[field].trim() : null;
            stored[field] = value && encrypted.includes(field) ? common.encryptSecret(value) : value;
        }
        return stored;
    } catch (error) {
        throw error;
    }
};

// Saved values -> plain values. null when the account isn't complete.
const decryptAccount = (provider, storedAccount) => {
    try {
        if (!storedAccount) return null;
        const { required, optional, encrypted } = PROVIDER_CREDENTIAL_FIELDS[provider];
        const plain = {};
        for (const field of [...required, ...optional]) {
            const value = storedAccount[field];
            plain[field] = value && encrypted.includes(field) ? common.decryptSecret(value) : (value || null);
        }
        return isAccountComplete(provider, plain) ? plain : null;
    } catch (error) {
        throw error;
    }
};

// The vendor's saved account for one provider (plain values), or null.
const fetchVendorAccount = async (vendorId, provider) => {
    try {
        // An explicit inclusion loads a select: false sub-path ('+path' only
        // works on the top-level field) - and only this one account.
        const companyMaster = await CompanyMaster.findOne({ vendorId, ...audit.notDeleted() })
            .select({ [`storageCredentials.${provider}`]: 1 })
            .lean();
        return decryptAccount(provider, companyMaster?.storageCredentials?.[provider]);
    } catch (error) {
        throw error;
    }
};

// Which provider and source apply right now to one media type (no
// credentials loaded).
const resolveProviderChoice = (mediaType, websiteMaster, companyMaster) => {
    try {
        const { fields } = MEDIA_TYPE_CONFIG[mediaType];
        const mainService = websiteMaster?.[fields.mainService] || null;
        const vendorService = companyMaster?.[fields.service] || null;
        if (websiteMaster?.[fields.enforceMainService] === true) {
            return { provider: mainService, source: CREDENTIAL_SOURCES.PLATFORM };
        }
        if (vendorService) {
            return { provider: vendorService, source: CREDENTIAL_SOURCES.VENDOR };
        }
        return { provider: mainService, source: CREDENTIAL_SOURCES.PLATFORM };
    } catch (error) {
        throw error;
    }
};

// Where a new upload of one media type goes.
// meta = { provider, credentials, storageAccount, source }.
const resolveUploadTarget = async ({ vendorId, mediaType, websiteMaster, companyMaster }) => {
    try {
        const { provider, source } = resolveProviderChoice(mediaType, websiteMaster, companyMaster);
        const typeLabel = MEDIA_TYPE_CONFIG[mediaType].label;

        if (!provider) {
            logger.logWarning('No storage provider configured', { vendorId, mediaType });
            return common.returnResult(false, 400, `${typeLabel} uploads have not been set up for this website yet. Please contact the website administrator.`);
        }

        if (provider === STORAGE_PROVIDERS.LOCAL) {
            const credentials = getLocalCredentials();
            if (!credentials.publicUrl) {
                logger.logWarning('LOCAL_STORAGE_PUBLIC_URL is not set', { vendorId, mediaType });
                return common.returnResult(false, 400, `Local ${typeLabel.toLowerCase()} storage has not been set up on this website yet. Please contact the website administrator.`);
            }
            return common.returnResult(true, 200, 'Storage account resolved', {
                provider, credentials, storageAccount: STORAGE_PROVIDERS.LOCAL, source
            });
        }

        if (!CREDENTIAL_PROVIDERS.includes(provider)) {
            throw new Error(`Unsupported storage provider: ${provider}`);
        }

        const providerLabel = getProviderLabel(provider);
        const credentials = source === CREDENTIAL_SOURCES.VENDOR
            ? await fetchVendorAccount(vendorId, provider)
            : getPlatformAccount(provider);

        if (!credentials) {
            logger.logWarning('Storage account not set up', { vendorId, mediaType, provider, source });
            const message = source === CREDENTIAL_SOURCES.VENDOR
                ? `Your ${providerLabel} account for ${typeLabel.toLowerCase()}s has not been set up yet. Please contact the website administrator.`
                : `${providerLabel} ${typeLabel.toLowerCase()} storage has not been set up on this website yet. Please contact the website administrator.`;
            return common.returnResult(false, 400, message);
        }

        return common.returnResult(true, 200, 'Storage account resolved', {
            provider,
            credentials,
            storageAccount: buildStorageAccountId(provider, credentials),
            source
        });
    } catch (error) {
        throw error;
    }
};

// Credentials of the account that holds an existing upload (to delete it):
// the vendor's own account of that provider, else the platform's - whichever
// matches asset.storageAccount. null when neither holds it any more (e.g.
// the vendor's account was replaced by another one since the upload).
const resolveAssetCredentials = async (vendorId, asset) => {
    try {
        if (asset.provider === STORAGE_PROVIDERS.LOCAL) return getLocalCredentials();

        const vendorAccount = await fetchVendorAccount(vendorId, asset.provider);
        if (vendorAccount && buildStorageAccountId(asset.provider, vendorAccount) === asset.storageAccount) {
            return vendorAccount;
        }
        const platformAccount = getPlatformAccount(asset.provider);
        if (platformAccount && buildStorageAccountId(asset.provider, platformAccount) === asset.storageAccount) {
            return platformAccount;
        }
        return null;
    } catch (error) {
        throw error;
    }
};

module.exports = {
    getProviderLabel,
    isAccountComplete,
    buildStorageAccountId,
    encryptAccount,
    decryptAccount,
    resolveProviderChoice,
    resolveUploadTarget,
    resolveAssetCredentials
};
