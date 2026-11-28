// Makes MongoDB's indexes match the models: builds the missing ones and drops
// the ones no model declares any more (e.g. the old audit-field indexes).
//
// Production runs with autoIndex OFF (config/dbConfig.js), so run this on
// every deploy that changes a model's indexes - and once after pulling a
// change like that in development too (autoIndex only builds, never drops):
//   npm run sync-indexes
//   npm run sync-indexes -- --dry-run     -> only list what would change
//
// Building an index on a big collection takes time and load; run it at a
// quiet moment. The _id index is never touched.
require('dotenv').config({ quiet: true });

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const MODELS_DIR = path.join(__dirname, '../models');

// Every model file directly in models/ (models/common holds shared fields only).
const loadModels = () => {
    try {
        return fs.readdirSync(MODELS_DIR)
            .filter((file) => file.endsWith('.js'))
            .map((file) => require(path.join(MODELS_DIR, file)));
    } catch (error) {
        throw error;
    }
};

const describe = (indexes) => {
    try {
        return indexes.map((index) => (typeof index === 'string' ? index : JSON.stringify(index.key || index)));
    } catch (error) {
        throw error;
    }
};

const main = async () => {
    try {
        const isDryRun = process.argv.includes('--dry-run');
        if (!process.env.MONGODB_URI) {
            console.error('MONGODB_URI is not set in .env.');
            process.exit(1);
        }

        await mongoose.connect(process.env.MONGODB_URI, { autoIndex: false, serverSelectionTimeoutMS: 5000 });
        const models = loadModels();

        for (const Model of models) {
            // Creates the collection if it doesn't exist yet, so diffIndexes works.
            await Model.createCollection();
            const { toDrop, toCreate } = await Model.diffIndexes();
            if (!toDrop.length && !toCreate.length) {
                console.log(`${Model.modelName}: up to date`);
                continue;
            }
            console.log(`${Model.modelName}:`);
            describe(toDrop).forEach((index) => console.log(`  - drop   ${index}`));
            describe(toCreate).forEach((index) => console.log(`  + create ${index}`));
            if (!isDryRun) await Model.syncIndexes();
        }

        console.log(isDryRun ? 'Dry run - nothing was changed.' : 'Indexes are in sync.');
        await mongoose.disconnect();
        process.exit(0);
    } catch (error) {
        console.error(`Could not sync indexes: ${error.message}`);
        try {
            await mongoose.disconnect();
        } catch (disconnectError) {
            // Already disconnected.
        }
        process.exit(1);
    }
};

main();
