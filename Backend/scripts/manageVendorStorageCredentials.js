// Saves, shows or removes a vendor's OWN storage accounts
// (CompanyMaster.storageCredentials), shared by images, videos and files. Secrets are encrypted with
// CREDENTIALS_ENCRYPTION_KEY - use the same key the server runs with.
//
// Usage (from the Backend folder):
//   npm run storage-credentials -- set    --domain acme.com --file seeds/private/storageCredentials.json
//   npm run storage-credentials -- view   --domain acme.com
//   npm run storage-credentials -- remove --domain acme.com --provider cloudinary
//
// The JSON file has one entry per provider to save (see
// seeds/storageCredentials.example.json). Keep it in seeds/private/
// (git-ignored) and delete it once saved. Providers not in the file are left
// unchanged. Then set the vendor's CompanyMaster.imageService / videoService /
// fileService to the provider each type should use.
//
// No restart or cache clear is needed: credentials are read from MongoDB on
// every upload and are never cached.
require('dotenv').config({ quiet: true });

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Vendor = require('../models/Vendor');
const CompanyMaster = require('../models/CompanyMaster');
const WebsiteMaster = require('../models/WebsiteMaster');
const audit = require('../utils/audit');
const { normalizeDomain } = require('../utils/domain');
const storageCredentialsService = require('../services/storageCredentialsService');
const { storageCredentialsFileSchema } = require('../middlewares/validations/storageCredentialsValidations');
const { CREDENTIAL_PROVIDERS, PROVIDER_CREDENTIAL_FIELDS, PROVIDER_LABELS } = require('../constants/storageConstants');
const { MEDIA_TYPE_VALUES, MEDIA_TYPE_CONFIG } = require('../constants/mediaConstants');

const COMMANDS = ['set', 'view', 'remove'];

const parseArgs = (argv) => {
    try {
        const args = { command: argv[0] };
        for (let i = 1; i < argv.length; i += 1) {
            if (argv[i].startsWith('--')) args[argv[i].slice(2)] = argv[i + 1];
        }
        return args;
    } catch (error) {
        throw error;
    }
};

const fail = async (message) => {
    try {
        console.error(message);
        await mongoose.disconnect().catch(() => {});
        process.exit(1);
    } catch (error) {
        process.exit(1);
    }
};

// Shows the first and last 2 characters only.
const mask = (value) => {
    try {
        if (!value) return '(not set)';
        return value.length <= 6 ? '******' : `${value.slice(0, 2)}******${value.slice(-2)}`;
    } catch (error) {
        throw error;
    }
};

const readCredentialsFile = (filePath) => {
    try {
        const raw = JSON.parse(fs.readFileSync(path.resolve(filePath), 'utf8'));
        const { error, value } = storageCredentialsFileSchema.validate(raw, {
            abortEarly: false,
            errors: { wrap: { label: false } }
        });
        if (error) {
            return { error: error.details.map((detail) => `  - ${detail.message.replace(/"/g, '')}`).join('\n') };
        }
        return { value };
    } catch (error) {
        throw error;
    }
};

const setCredentials = async (companyMaster, filePath) => {
    try {
        if (!filePath) return fail('--file is required for set.');
        const { error, value } = readCredentialsFile(filePath);
        if (error) return fail(`The credentials file is not valid:\n${error}`);

        const $set = { ...audit.updateAudit(null) };
        for (const [provider, plain] of Object.entries(value)) {
            $set[`storageCredentials.${provider}`] = storageCredentialsService.encryptAccount(provider, plain);
        }
        await CompanyMaster.updateOne({ _id: companyMaster._id }, { $set });

        console.log(`Saved: ${Object.keys(value).map((provider) => PROVIDER_LABELS[provider]).join(', ')}.`);
        console.log(`Now delete ${filePath}.`);
    } catch (error) {
        throw error;
    }
};

const removeCredentials = async (companyMaster, provider) => {
    try {
        if (!CREDENTIAL_PROVIDERS.includes(provider)) {
            return fail(`--provider must be one of: ${CREDENTIAL_PROVIDERS.join(', ')}.`);
        }
        await CompanyMaster.updateOne(
            { _id: companyMaster._id },
            { $unset: { [`storageCredentials.${provider}`]: '' }, $set: audit.updateAudit(null) }
        );
        console.log(`Removed the ${PROVIDER_LABELS[provider]} account. Images, videos and files already stored in it can no longer be deleted from storage by the app.`);
    } catch (error) {
        throw error;
    }
};

const viewCredentials = async (companyMaster) => {
    try {
        const websiteMaster = await WebsiteMaster.findOne(audit.notDeleted()).lean();
        for (const mediaType of MEDIA_TYPE_VALUES) {
            const { label, fields } = MEDIA_TYPE_CONFIG[mediaType];
            const { provider, source } = storageCredentialsService.resolveProviderChoice(mediaType, websiteMaster, companyMaster);
            console.log(`${label}s are uploaded to: ${provider ? `${PROVIDER_LABELS[provider]} (${source} account)` : 'nothing - no provider configured'}`);
            console.log(`  CompanyMaster.${fields.service}: ${companyMaster[fields.service] || '(not set)'}`);
            console.log(`  WebsiteMaster.${fields.mainService}: ${websiteMaster?.[fields.mainService] || '(not set)'}, enforced: ${websiteMaster?.[fields.enforceMainService] === true}`);
        }
        console.log('');
        console.log("Vendor's own accounts:");

        const stored = companyMaster.storageCredentials || {};
        for (const provider of CREDENTIAL_PROVIDERS) {
            const account = storageCredentialsService.decryptAccount(provider, stored[provider]);
            if (!stored[provider]) {
                console.log(`  ${PROVIDER_LABELS[provider]}: not saved`);
                continue;
            }
            const { required, optional, encrypted } = PROVIDER_CREDENTIAL_FIELDS[provider];
            console.log(`  ${PROVIDER_LABELS[provider]}: ${account ? 'complete' : 'INCOMPLETE'}`);
            for (const field of [...required, ...optional]) {
                const value = encrypted.includes(field)
                    ? mask(stored[provider][field] ? storageCredentialsService.decryptAccount(provider, stored[provider])?.[field] : null)
                    : (stored[provider][field] || '(not set)');
                console.log(`    ${field}: ${value}`);
            }
        }
    } catch (error) {
        throw error;
    }
};

const main = async () => {
    try {
        const args = parseArgs(process.argv.slice(2));
        const domain = normalizeDomain(args.domain || '');
        if (!COMMANDS.includes(args.command) || !domain) {
            return fail(`Usage: npm run storage-credentials -- <${COMMANDS.join('|')}> --domain <domain> [--file <json>] [--provider <name>]`);
        }

        await mongoose.connect(process.env.MONGODB_URI);

        const vendor = await Vendor.findOne({ domains: domain, ...audit.notDeleted() }).select('_id name').lean();
        if (!vendor) return fail(`No vendor has the domain "${domain}".`);

        const companyMaster = await CompanyMaster.findOne({ vendorId: vendor._id, ...audit.notDeleted() })
            .select('+storageCredentials')
            .lean();
        if (!companyMaster) return fail(`${vendor.name} has no CompanyMaster yet. Create it first.`);

        if (args.command === 'set') await setCredentials(companyMaster, args.file);
        if (args.command === 'remove') await removeCredentials(companyMaster, args.provider);
        if (args.command === 'view') await viewCredentials(companyMaster);

        await mongoose.disconnect();
        process.exit(0);
    } catch (error) {
        await fail(`Failed: ${error.message}`);
    }
};

main();
