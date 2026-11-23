const RoleMaster = require('../models/RoleMaster');
const redisService = require('./redisService');
const featureAccessService = require('./featureAccessService');
const redisKeys = require('../utils/redisKeys');
const audit = require('../utils/audit');
const { ACTION_VALUES } = require('../constants/moduleConstants');
const { USER_ROLES } = require('../constants/authConstants');
const { STATUS } = require('../constants/statusConstants');

const CACHE_TTL_SECONDS = 3600;

const findRole = async (vendorId, roleId) => {
    try {
        return await RoleMaster.findOne({ _id: roleId, vendorId, ...audit.notDeleted() }).lean();
    } catch (error) {
        throw error;
    }
};

// Cached role lookup - runs on every permission check.
const fetchRole = async (vendorId, roleId) => {
    try {
        if (!roleId) return null;
        return await redisService.getOrSet(
            redisKeys.role(vendorId, roleId),
            () => findRole(vendorId, roleId),
            CACHE_TTL_SECONDS
        );
    } catch (error) {
        throw error;
    }
};

const clearRoleCache = async (vendorId, roleId) => {
    try {
        await redisService.del(redisKeys.role(vendorId, roleId));
    } catch (error) {
        throw error;
    }
};

const allActions = (value) => {
    try {
        return Object.fromEntries(ACTION_VALUES.map((action) => [action, value]));
    } catch (error) {
        throw error;
    }
};

// What a logged-in user may do, as { MODULE_CODE: { view, create, update, delete } }.
//   owner          -> every action on every module provided to the vendor
//   other 'vendor' -> what their ACTIVE role grants, limited to provided modules
//   'user'         -> nothing (website visitors never get admin access)
const getEffectivePermissions = async (user, websiteMaster, companyMaster) => {
    try {
        const permissions = {};
        if (!user || user.role !== USER_ROLES.VENDOR) return permissions;

        const providedModules = featureAccessService.getProvidedModules(websiteMaster, companyMaster);

        if (user.isOwner) {
            for (const module of providedModules) permissions[module.code] = allActions(true);
            return permissions;
        }

        const role = await fetchRole(user.vendorId, user.roleId);
        if (!role || role.status !== STATUS.ACTIVE) return permissions;

        const providedCodes = new Set(providedModules.map((module) => module.code));
        for (const entry of role.permissions || []) {
            if (!providedCodes.has(entry.module)) continue;
            const granted = Object.fromEntries(ACTION_VALUES.map((action) => [action, entry[action] === true]));
            if (Object.values(granted).some(Boolean)) permissions[entry.module] = granted;
        }
        return permissions;
    } catch (error) {
        throw error;
    }
};

const hasPermission = async (user, moduleCode, action, websiteMaster, companyMaster) => {
    try {
        const permissions = await getEffectivePermissions(user, websiteMaster, companyMaster);
        return permissions[moduleCode]?.[action] === true;
    } catch (error) {
        throw error;
    }
};

// True when every right in `requested` ([{ module, view, ... }]) is also in
// `held` ({ MODULE: { view, ... } }). Used so a non-owner can never hand out
// more access than they have (via a role they edit or a user they create).
const isWithinPermissions = (requested, held) => {
    try {
        return (requested || []).every((entry) =>
            ACTION_VALUES.every((action) => entry[action] !== true || held[entry.module]?.[action] === true)
        );
    } catch (error) {
        throw error;
    }
};

module.exports = {
    fetchRole,
    clearRoleCache,
    getEffectivePermissions,
    hasPermission,
    isWithinPermissions
};
