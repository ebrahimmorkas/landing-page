// Creates a vendor's OWNER account (role 'vendor', isOwner: true) - the one
// account the platform owner creates by hand. Everything else (admin users,
// visitors) is created through the app.
//
// Usage (from the Backend folder):
//   OWNER_PASSWORD='...' node scripts/createVendorOwner.js --domain acme.com --name "Ali Khan" --email ali@acme.com [--phone +971500000000]
//
// The password is read from OWNER_PASSWORD (not a command-line flag) so it
// doesn't end up in your shell history.
require('dotenv').config({ quiet: true });

const mongoose = require('mongoose');
const Vendor = require('../models/Vendor');
const User = require('../models/User');
const audit = require('../utils/audit');
const common = require('../utils/common');
const { hashPassword } = require('../utils/password');
const { normalizeDomain } = require('../utils/domain');
const { USER_ROLES, PASSWORD_MIN_LENGTH } = require('../constants/authConstants');

const parseArgs = (argv) => {
    try {
        const args = {};
        for (let i = 0; i < argv.length; i += 1) {
            if (argv[i].startsWith('--')) args[argv[i].slice(2)] = argv[i + 1];
        }
        return args;
    } catch (error) {
        throw error;
    }
};

const main = async () => {
    try {
        const args = parseArgs(process.argv.slice(2));
        const password = process.env.OWNER_PASSWORD;
        const domain = normalizeDomain(args.domain || '');
        const email = (args.email || '').trim().toLowerCase();

        if (!domain || !args.name || !email || !password) {
            console.error('Required: --domain, --name, --email and the OWNER_PASSWORD environment variable.');
            process.exit(1);
        }
        if (password.length < PASSWORD_MIN_LENGTH) {
            console.error(`OWNER_PASSWORD must be at least ${PASSWORD_MIN_LENGTH} characters.`);
            process.exit(1);
        }

        await mongoose.connect(process.env.MONGODB_URI);

        const vendor = await Vendor.findOne({ domains: domain, ...audit.notDeleted() }).lean();
        if (!vendor) {
            console.error(`No vendor has the domain "${domain}". Create the vendor first.`);
            process.exit(1);
        }

        const owner = await User.create({
            vendorId: vendor._id,
            role: USER_ROLES.VENDOR,
            isOwner: true,
            name: args.name,
            email,
            phone: args.phone || null,
            password: await hashPassword(password),
            ...audit.createAudit(null)
        });

        console.log(`Owner created for ${vendor.name} (${domain}): ${owner.email} - userId ${owner._id}`);
        await mongoose.disconnect();
    } catch (error) {
        if (common.isDuplicateKeyError(error)) {
            console.error('An account with this email or phone already exists for this vendor.');
        } else {
            console.error('Failed to create the owner:', error);
        }
        await mongoose.disconnect().catch(() => {});
        process.exit(1);
    }
};

main();
