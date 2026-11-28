// Saves a vendor's website layout (LayoutMaster) from a layout file - the
// only way a layout is written. The file is merged with the template it
// extends (Backend/layouts/templates/), checked completely, and only then
// saved; the vendor's cached layout is cleared so the website shows it at once.
//
// Usage (from the Backend folder):
//   npm run apply-layout -- --file layouts/vendors/acme.json --dry-run
//       -> only checks the file and prints a summary (no database needed)
//   npm run apply-layout -- --file layouts/vendors/acme.json --vendor <vendorId>
//       -> checks and saves it for that vendor
//
// See Backend/layouts/README.md for the file format.
require('dotenv').config({ quiet: true });

const mongoose = require('mongoose');
const { createClient } = require('redis');
const Vendor = require('../models/Vendor');
const LayoutMaster = require('../models/LayoutMaster');
const PageContent = require('../models/PageContent');
const audit = require('../utils/audit');
const redisKeys = require('../utils/redisKeys');
const layoutTree = require('../utils/layoutTree');
const { isValidObjectId } = require('../utils/common');
const { validateLayout } = require('../utils/layoutValidator');
const { loadLayoutFile } = require('./lib/layoutFile');
const { LAYOUT_SCHEMA_VERSION } = require('../constants/layoutConstants');

const MAX_ORPHANS_LISTED = 20;

const parseArgs = (argv) => {
    try {
        const args = {};
        for (let i = 0; i < argv.length; i += 1) {
            if (!argv[i].startsWith('--')) continue;
            const name = argv[i].slice(2);
            const next = argv[i + 1];
            if (next && !next.startsWith('--')) {
                args[name] = next;
                i += 1;
            } else {
                args[name] = true;
            }
        }
        return args;
    } catch (error) {
        throw error;
    }
};

const printSummary = (layout) => {
    try {
        const nodes = layoutTree.listNodes(layout);
        const contentNodes = layoutTree.listContentNodes(layout);
        console.log(`Template:  ${layout.template || '(none)'}`);
        console.log(`Pages:     ${layout.pages.map((page) => `${page.path} (${page.key})`).join(', ')}`);
        console.log(`Nodes:     ${nodes.length}, of which the vendor fills in ${contentNodes.length}: ${contentNodes.map((node) => node.nodeId).join(', ') || '-'}`);
        console.log(`Menus:     navbar ${layout.navigation.navbar.length}, sidebar ${layout.navigation.sidebar.length}, footer ${layout.navigation.footer.length} links`);
    } catch (error) {
        throw error;
    }
};

// Creates the vendor's layout or replaces the existing one.
const saveLayout = async (vendorId, layout) => {
    try {
        const fields = {
            schemaVersion: LAYOUT_SCHEMA_VERSION,
            template: layout.template,
            theme: layout.theme,
            shell: layout.shell,
            pages: layout.pages,
            navigation: layout.navigation
        };
        const existing = await LayoutMaster.exists({ vendorId, ...audit.notDeleted() });
        if (existing) {
            await LayoutMaster.updateOne(
                { _id: existing._id, vendorId },
                { $set: { ...fields, ...audit.updateAudit(null) } },
                { runValidators: true }
            );
            return 'updated';
        }
        await LayoutMaster.create({ vendorId, ...fields, ...audit.createAudit(null) });
        return 'created';
    } catch (error) {
        throw error;
    }
};

// Content the vendor saved for sections that are not in the new layout.
// It is kept (and shown again if the section comes back), just not shown.
const reportOrphanedContent = async (vendorId, layout) => {
    try {
        const nodeIds = layoutTree.listContentNodes(layout).map((node) => node.nodeId);
        const orphans = await PageContent.find({ vendorId, nodeId: { $nin: nodeIds }, ...audit.notDeleted() })
            .select('nodeId component')
            .limit(MAX_ORPHANS_LISTED)
            .lean();
        if (orphans.length > 0) {
            console.log(`Note: content saved for sections no longer in the layout is kept but not shown: ${orphans.map((doc) => `${doc.nodeId} (${doc.component})`).join(', ')}`);
        }
    } catch (error) {
        throw error;
    }
};

// The website reads the layout from Redis for up to an hour. Never fails the
// command: the layout is already saved.
const clearLayoutCache = async (vendorId) => {
    let client = null;
    try {
        if (process.env.IS_REDIS_SERVER_ON !== '1') return;
        client = createClient({
            url: process.env.REDIS_URL || 'redis://localhost:6379',
            password: process.env.REDIS_PASSWORD || undefined,
            socket: { connectTimeout: 5000, reconnectStrategy: false }
        });
        client.on('error', () => {});
        await client.connect();
        await client.del(redisKeys.layoutMaster(vendorId));
        await client.close();
        console.log('Cache cleared - the website shows the new layout now.');
    } catch (error) {
        console.warn(`Could not clear the cached layout (${error.message}). The old one is shown for up to an hour, or run: npm run clear-cache -- --vendor ${vendorId}`);
        try {
            if (client) client.destroy();
        } catch (closeError) {
            // Already closed.
        }
    }
};

const main = async () => {
    try {
        const args = parseArgs(process.argv.slice(2));
        const isDryRun = args['dry-run'] === true;

        if (!args.file || args.file === true) {
            console.error('Required: --file <layout file>, and --vendor <vendorId> (or --dry-run to only check the file).');
            process.exit(1);
        }
        if (!isDryRun && (!args.vendor || args.vendor === true || !isValidObjectId(args.vendor))) {
            console.error('--vendor needs a valid vendor id (24 hex characters), or use --dry-run to only check the file.');
            process.exit(1);
        }

        let input;
        try {
            input = loadLayoutFile(args.file);
        } catch (fileError) {
            console.error(fileError.message);
            process.exit(1);
        }

        const { errors, warnings, layout } = validateLayout(input);
        warnings.forEach((warning) => console.warn(`Warning: ${warning}`));
        if (errors.length > 0) {
            console.error(`The layout has ${errors.length} problem${errors.length === 1 ? '' : 's'} - nothing was saved:`);
            errors.forEach((message) => console.error(`  - ${message}`));
            process.exit(1);
        }

        printSummary(layout);
        if (isDryRun) {
            console.log('Dry run: the layout is valid. Nothing was saved.');
            process.exit(0);
        }

        await mongoose.connect(process.env.MONGODB_URI);
        const vendor = await Vendor.findOne({ _id: args.vendor, ...audit.notDeleted() }).select('name').lean();
        if (!vendor) {
            console.error(`No vendor with id ${args.vendor}.`);
            await mongoose.disconnect();
            process.exit(1);
        }

        const outcome = await saveLayout(vendor._id, layout);
        console.log(`Layout ${outcome} for ${vendor.name} (${vendor._id}).`);
        await reportOrphanedContent(vendor._id, layout);
        await mongoose.disconnect();
        await clearLayoutCache(vendor._id);
        process.exit(0);
    } catch (error) {
        console.error('Failed to apply the layout:', error);
        await mongoose.disconnect().catch(() => {});
        process.exit(1);
    }
};

main();
