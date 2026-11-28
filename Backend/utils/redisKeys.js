// Builds a key function that never throws silently - every key goes through here.
const key = (build) => (...args) => {
    try {
        return build(...args);
    } catch (error) {
        throw error;
    }
};

const redisKeys = {
    vendorByDomain: key((domain) => `vendor-domain:${domain}`),
    websiteMaster: key(() => `website-master`),
    companyMaster: key((vendorId) => `company-master:${vendorId}`),
    companySettings: key((vendorId) => `company-settings:${vendorId}`),
    role: key((vendorId, roleId) => `role:${vendorId}:${roleId}`),
    // The fields authenticate needs about a logged-in account.
    authUser: key((vendorId, userId) => `auth-user:${vendorId}:${userId}`),
    // The vendor's active announcements, for the public website.
    publicAnnouncements: key((vendorId) => `announcements-public:${vendorId}`),
    publicBanners: key((vendorId) => `banners-public:${vendorId}`)
};

module.exports = redisKeys;
