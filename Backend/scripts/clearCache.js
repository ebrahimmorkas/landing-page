// Clears this app's Redis cache, so changes made directly in MongoDB (Vendor,
// WebsiteMaster, CompanyMaster...) are picked up at once instead of after the
// 1-hour cache lifetime.
//
// Usage (from the Backend folder):
//   npm run clear-cache                                  -> every cache entry of this app
//   npm run clear-cache -- --website-master              -> WebsiteMaster
//   npm run clear-cache -- --vendor <vendorId>           -> that vendor's CompanyMaster, CompanySettings,
//                                                           roles, logged-in accounts, public
//                                                           announcements and banners, layout,
//                                                           public page content and domain lookups
//   npm run clear-cache -- --domain acme.com             -> one domain lookup
// Options can be combined, e.g. --website-master --vendor <vendorId>.
//
// Only this app's keys (utils/redisKeys.js) are deleted - never FLUSHDB, so
// other data in the same Redis is safe.
require('dotenv').config({ quiet: true });

const { createClient } = require('redis');
const redisKeys = require('../utils/redisKeys');
const { normalizeDomain } = require('../utils/domain');
const { isValidObjectId } = require('../utils/common');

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

// Every key matching a pattern (SCAN - doesn't block Redis like KEYS does).
const findKeys = async (client, pattern) => {
    try {
        const keys = [];
        for await (const batch of client.scanIterator({ MATCH: pattern, COUNT: 500 })) {
            keys.push(...(Array.isArray(batch) ? batch : [batch]));
        }
        return keys;
    } catch (error) {
        throw error;
    }
};

// Domain lookups that point to this vendor (read from the cached value, so a
// domain just removed from the vendor in MongoDB is cleared too).
const findVendorDomainKeys = async (client, vendorId) => {
    try {
        const keys = await findKeys(client, redisKeys.vendorByDomain('*'));
        const matching = [];
        for (const key of keys) {
            const value = await client.get(key);
            try {
                if (value && String(JSON.parse(value)?._id) === String(vendorId)) matching.push(key);
            } catch (parseError) {
                // Unreadable entry - clear it as well, it's useless anyway.
                matching.push(key);
            }
        }
        return matching;
    } catch (error) {
        throw error;
    }
};

const collectKeys = async (client, args) => {
    try {
        const keys = new Set();
        const add = (list) => list.forEach((key) => keys.add(key));
        const targeted = args['website-master'] || args.vendor || args.domain;

        if (!targeted) {
            for (const pattern of [
                redisKeys.vendorByDomain('*'),
                redisKeys.websiteMaster(),
                redisKeys.companyMaster('*'),
                redisKeys.companySettings('*'),
                redisKeys.role('*', '*'),
                redisKeys.authUser('*', '*'),
                redisKeys.publicAnnouncements('*'),
                redisKeys.publicBanners('*'),
                redisKeys.layoutMaster('*'),
                redisKeys.publicPageContent('*')
            ]) {
                add(await findKeys(client, pattern));
            }
            return [...keys];
        }

        if (args['website-master']) add([redisKeys.websiteMaster()]);

        if (args.vendor) {
            add([
                redisKeys.companyMaster(args.vendor),
                redisKeys.companySettings(args.vendor),
                redisKeys.publicAnnouncements(args.vendor),
                redisKeys.publicBanners(args.vendor),
                redisKeys.layoutMaster(args.vendor),
                redisKeys.publicPageContent(args.vendor)
            ]);
            add(await findKeys(client, redisKeys.role(args.vendor, '*')));
            add(await findKeys(client, redisKeys.authUser(args.vendor, '*')));
            add(await findVendorDomainKeys(client, args.vendor));
        }

        if (args.domain) add([redisKeys.vendorByDomain(normalizeDomain(args.domain))]);

        return [...keys];
    } catch (error) {
        throw error;
    }
};

const main = async () => {
    let client = null;
    try {
        const args = parseArgs(process.argv.slice(2));

        if (args.vendor !== undefined && (args.vendor === true || !isValidObjectId(args.vendor))) {
            console.error('--vendor needs a valid vendor id (24 hex characters).');
            process.exit(1);
        }
        if (args.domain !== undefined && (args.domain === true || !normalizeDomain(args.domain))) {
            console.error('--domain needs a domain, e.g. --domain acme.com');
            process.exit(1);
        }

        client = createClient({
            url: process.env.REDIS_URL || 'redis://localhost:6379',
            password: process.env.REDIS_PASSWORD || undefined,
            // Give up instead of retrying forever - this is a one-off command.
            socket: { connectTimeout: 5000, reconnectStrategy: false }
        });
        client.on('error', () => {});
        await client.connect();

        const keys = await collectKeys(client, args);
        if (keys.length === 0) {
            console.log('Nothing to clear - no matching cache entries.');
        } else {
            await client.del(keys);
            console.log(`Cleared ${keys.length} cache entr${keys.length === 1 ? 'y' : 'ies'}:`);
            keys.forEach((key) => console.log(`  ${key}`));
        }

        await client.close();
        process.exit(0);
    } catch (error) {
        console.error(`Could not clear the cache: ${error.message}`);
        console.error('Is Redis running, and are REDIS_URL / REDIS_PASSWORD in .env correct?');
        try {
            if (client) client.destroy();
        } catch (closeError) {
            // Already closed.
        }
        process.exit(1);
    }
};

main();
