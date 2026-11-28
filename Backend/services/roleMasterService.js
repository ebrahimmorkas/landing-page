const RoleMaster = require('../models/RoleMaster');
const User = require('../models/User');
const permissionService = require('./permissionService');
const featureAccessService = require('./featureAccessService');
const logger = require('../utils/logger');
const common = require('../utils/common');
const audit = require('../utils/audit');
const { ACTION_VALUES } = require('../constants/moduleConstants');
const { STATUS } = require('../constants/statusConstants');

const ROLE_NAME_TAKEN = 'A role with this name already exists.';
// Labels for the generic helpers in utils/common.js ("Role not found", result.meta.role).
const ROLE_OPTIONS = { label: 'Role', key: 'role', duplicateMessage: ROLE_NAME_TAKEN };

// Keeps only modules that grant at least one action, one entry per module.
const normalizePermissions = (permissions = []) => {
    try {
        const byModule = new Map();
        for (const entry of permissions) {
            const rights = Object.fromEntries(ACTION_VALUES.map((action) => [action, entry[action] === true]));
            if (Object.values(rights).some(Boolean)) byModule.set(entry.module, { module: entry.module, ...rights });
        }
        return [...byModule.values()];
    } catch (error) {
        throw error;
    }
};

// Checks a role's permissions before saving:
//   - only modules provided to the vendor (WebsiteMaster + CompanyMaster)
//   - a non-owner can't grant rights they don't hold themselves
const validatePermissions = async (permissions, actor, websiteMaster, companyMaster) => {
    try {
        const providedCodes = new Set(
            featureAccessService.getProvidedModules(websiteMaster, companyMaster).map((module) => module.code)
        );
        const notProvided = permissions.filter((entry) => !providedCodes.has(entry.module)).map((entry) => entry.module);
        if (notProvided.length) {
            return common.returnResult(false, 400, `These modules are not available for your website: ${notProvided.join(', ')}`);
        }

        if (!actor.isOwner) {
            const held = await permissionService.getEffectivePermissions(actor, websiteMaster, companyMaster);
            if (!permissionService.isWithinPermissions(permissions, held)) {
                return common.returnResult(false, 403, 'You cannot give a role more access than you have yourself.', {
                    reason: 'PERMISSION_ESCALATION'
                });
            }
        }
        return common.returnResult(true, 200, 'Permissions are valid');
    } catch (error) {
        throw error;
    }
};

// A non-owner can't change the role they themselves have (that would let
// them raise their own access).
const isOwnRole = (actor, roleId) => {
    try {
        return !actor.isOwner && actor.roleId && String(actor.roleId) === String(roleId);
    } catch (error) {
        throw error;
    }
};

// The modules (and actions) the role form can offer.
const getAssignableModules = async ({ websiteMaster, companyMaster }) => {
    try {
        const modules = featureAccessService.getProvidedModules(websiteMaster, companyMaster)
            .map((module) => ({ code: module.code, label: module.label, actions: ACTION_VALUES }));
        return common.returnResult(true, 200, 'Modules fetched successfully', { modules });
    } catch (error) {
        throw error;
    }
};

// One page of the vendor's roles, newest first.
const listRoles = async (vendorId, { page, limit } = {}) => {
    try {
        return await common.getAll(RoleMaster, {}, vendorId, { ...ROLE_OPTIONS, page, limit });
    } catch (error) {
        throw error;
    }
};

const getRole = async (vendorId, roleId) => {
    try {
        return await common.getByID(RoleMaster, roleId, vendorId, ROLE_OPTIONS);
    } catch (error) {
        throw error;
    }
};

const createRole = async ({ name, description, permissions }, vendorId, actor, vendorConfig) => {
    try {
        const normalized = normalizePermissions(permissions);
        const check = await validatePermissions(normalized, actor, vendorConfig.websiteMaster, vendorConfig.companyMaster);
        if (!check.isSuccess) return check;

        const role = await RoleMaster.create({
            vendorId,
            name,
            nameKey: name.toLowerCase(),
            description: description || null,
            permissions: normalized,
            ...audit.createAudit(actor._id)
        });

        logger.logInfo(1, 0, 'Role created', { vendorId, roleId: role._id });
        return common.returnResult(true, 201, 'Role created successfully', { role: role.toObject() });
    } catch (error) {
        if (common.isDuplicateKeyError(error)) return common.returnResult(false, 409, ROLE_NAME_TAKEN);
        throw error;
    }
};

// Every change to a role must drop its cached permissions.
const clearCacheOnSuccess = async (result, vendorId, roleId) => {
    try {
        if (result.isSuccess) await permissionService.clearRoleCache(vendorId, roleId);
        return result;
    } catch (error) {
        throw error;
    }
};

const updateRole = async (vendorId, roleId, data, actor, vendorConfig) => {
    try {
        if (isOwnRole(actor, roleId)) {
            return common.returnResult(false, 403, 'You cannot change your own role.', { reason: 'OWN_ROLE_CHANGE', roleId });
        }

        const set = {};
        if (data.name !== undefined) {
            set.name = data.name;
            set.nameKey = data.name.toLowerCase();
        }
        if (data.description !== undefined) set.description = data.description || null;
        if (data.permissions !== undefined) {
            set.permissions = normalizePermissions(data.permissions);
            const check = await validatePermissions(set.permissions, actor, vendorConfig.websiteMaster, vendorConfig.companyMaster);
            if (!check.isSuccess) return check;
        }

        const result = await common.updateById(RoleMaster, roleId, set, actor._id, vendorId, ROLE_OPTIONS);
        await clearCacheOnSuccess(result, vendorId, roleId);
        if (result.isSuccess) logger.logInfo(1, 0, 'Role updated', { vendorId, roleId });
        return result;
    } catch (error) {
        throw error;
    }
};

const changeRoleStatus = async (vendorId, roleId, status, actor) => {
    try {
        if (isOwnRole(actor, roleId)) {
            return common.returnResult(false, 403, 'You cannot change your own role.', { reason: 'OWN_ROLE_CHANGE', roleId });
        }

        const changeStatus = status === STATUS.ACTIVE ? common.setActiveStatusToTrue : common.setActiveStatusToFalse;
        const result = await changeStatus(RoleMaster, roleId, actor._id, vendorId, ROLE_OPTIONS);
        await clearCacheOnSuccess(result, vendorId, roleId);
        if (result.isSuccess) logger.logInfo(1, 0, 'Role status changed', { vendorId, roleId, status });
        return result;
    } catch (error) {
        throw error;
    }
};

// A role still assigned to users can't be deleted - reassign them first.
const deleteRole = async (vendorId, roleId, actor) => {
    try {
        if (isOwnRole(actor, roleId)) {
            return common.returnResult(false, 403, 'You cannot delete your own role.', { reason: 'OWN_ROLE_CHANGE', roleId });
        }

        const assignedCount = await User.countDocuments({ vendorId, roleId, ...audit.notDeleted() });
        if (assignedCount > 0) {
            return common.returnResult(false, 409, `This role is assigned to ${assignedCount} user(s). Assign them another role first.`);
        }

        const result = await common.softDelete(RoleMaster, roleId, actor._id, vendorId, ROLE_OPTIONS);
        await clearCacheOnSuccess(result, vendorId, roleId);
        if (!result.isSuccess) return result;

        logger.logInfo(1, 0, 'Role deleted', { vendorId, roleId });
        return common.returnResult(true, 200, result.message);
    } catch (error) {
        throw error;
    }
};

module.exports = {
    getAssignableModules,
    listRoles,
    getRole,
    createRole,
    updateRole,
    changeRoleStatus,
    deleteRole
};
