const { FEATURE_FLAG_VALUES } = require('../../constants/featureConstants');

// One Boolean per feature switch (constants/featureConstants.js), default
// OFF. Spread into BOTH WebsiteMaster and CompanyMaster so the names always
// match.
const featureFlagFields = Object.fromEntries(
    FEATURE_FLAG_VALUES.map((flag) => [flag, { type: Boolean, default: false }])
);

module.exports = { featureFlagFields };
