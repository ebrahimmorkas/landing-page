const User = require('../models/User');
const RoleMaster = require('../models/RoleMaster');
const sessionService = require('./sessionService');
const userService = require('./userService');
const permissionService = require('./permissionService');
const logger = require('../utils/logger');
const common = require('../utils/common');
const audit = require('../utils/audit');
const { hashPassword } = require('../utils/password');
const { USER_ROLES } = require('../constants/authConstants');
const { STATUS } = require('../constants/statusConstants');

// The Users module: admin-panel accounts the vendor creates for their team
// (role 'vendor', isOwner false, with a Role Master role). Website visitors
// and the owner are never managed here.

const EMAIL_OR_PHONE_TAKEN = 'An account with this email or phone number already exists.';
const ADMIN_USER_FIELDS = '-password';

// Options for the generic helpers in utils/common.js: only the vendor's
// admin users (never the owner or website visitors), never the password.
const ADMIN_USER_OPTIONS = {
    label: 'User',
    key: 'user',
    filter: { role: USER_ROLES.VENDOR, isOwner: { $ne: true } },
    select: ADMIN_USER_FIELDS,
    duplicateMessage: EMAIL_OR_PHONE_TAKEN
};

// The role must be an ACTIVE role of this vendor, and a non-owner can only
// assign a role that grants no more than they have.
const validateAssignableRole = async (vendorId, roleId, actor, vendorConfig) => {
    try {
        const roleResult = await common.getByID(RoleMaster, roleId, vendorId, { key: 'role', filter: { status: STATUS.ACTIVE } });
        if (!roleResult.isSuccess) {
            return common.returnResult(false, 400, 'The selected role does not exist or is inactive.');
        }
        const { role } = roleResult.meta;

        if (!actor.isOwner) {
            const held = await permissionService.getEffectivePermissions(actor, vendorConfig.websiteMaster, vendorConfig.companyMaster);
            if (!permissionService.isWithinPermissions(role.permissions, held)) {
                return common.returnResult(false, 403, 'You cannot assign a role with more access than you have yourself.', {
                    reason: 'PERMISSION_ESCALATION', roleId
                });
            }
        }
        return common.returnResult(true, 200, 'Role is assignable');
    } catch (error) {
        throw error;
    }
};

// Nobody changes their own account here (status, role, delete) - that would
// let an admin user raise their own access or lock themselves out.
const isSelf = (actor, userId) => {
    try {
        return String(actor._id) === String(userId);
    } catch (error) {
        throw error;
    }
};

// One page of the vendor's admin users, newest first.
const listAdminUsers = async (vendorId, { page, limit } = {}) => {
    try {
        return await common.getAll(User, ADMIN_USER_OPTIONS.filter, vendorId, {
            ...ADMIN_USER_OPTIONS,
            page,
            limit,
            populate: { path: 'roleId', select: 'name status' }
        });
    } catch (error) {
        throw error;
    }
};

const getAdminUser = async (vendorId, userId) => {
    try {
        return await common.getByID(User, userId, vendorId, {
            ...ADMIN_USER_OPTIONS,
            populate: { path: 'roleId', select: 'name status' }
        });
    } catch (error) {
        throw error;
    }
};

const createAdminUser = async ({ name, email, phone, password, roleId }, vendorId, actor, vendorConfig) => {
    try {
        const roleCheck = await validateAssignableRole(vendorId, roleId, actor, vendorConfig);
        if (!roleCheck.isSuccess) return roleCheck;

        const duplicate = await User.exists({
            vendorId,
            ...audit.notDeleted(),
            $or: [{ email }, ...(phone ? [{ phone }] : [])]
        });
        if (duplicate) {
            return common.returnResult(false, 409, EMAIL_OR_PHONE_TAKEN);
        }

        const created = await User.create({
            vendorId,
            role: USER_ROLES.VENDOR,
            isOwner: false,
            roleId,
            name,
            email,
            phone: phone || null,
            password: await hashPassword(password),
            ...audit.createAudit(actor._id)
        });

        logger.logInfo(1, 0, 'Admin user created', { vendorId, userId: created._id, roleId });
        const { password: _omit, ...user } = created.toObject();
        return common.returnResult(true, 201, 'User created successfully', { user });
    } catch (error) {
        if (common.isDuplicateKeyError(error)) return common.returnResult(false, 409, EMAIL_OR_PHONE_TAKEN);
        throw error;
    }
};

const updateAdminUser = async (vendorId, userId, data, actor, vendorConfig) => {
    try {
        if (isSelf(actor, userId) && (data.roleId !== undefined || data.password !== undefined)) {
            return common.returnResult(false, 403, 'You cannot change your own role or password here.', { reason: 'SELF_CHANGE' });
        }

        const set = {};
        if (data.name !== undefined) set.name = data.name;
        if (data.phone !== undefined) set.phone = data.phone || null;
        if (data.roleId !== undefined) {
            const roleCheck = await validateAssignableRole(vendorId, data.roleId, actor, vendorConfig);
            if (!roleCheck.isSuccess) return roleCheck;
            set.roleId = data.roleId;
        }
        if (data.password !== undefined) {
            set.password = await hashPassword(data.password);
            set.passwordChangedAt = new Date();
        }

        const result = await common.updateById(User, userId, set, actor._id, vendorId, ADMIN_USER_OPTIONS);
        if (!result.isSuccess) return result;
        await Promise.all([
            userService.clearAuthUserCache(vendorId, userId),
            // A new password ends every existing login of that user.
            data.password !== undefined ? sessionService.revokeAllSessions(userId) : null
        ]);

        logger.logInfo(1, 0, 'Admin user updated', { vendorId, userId });
        return result;
    } catch (error) {
        throw error;
    }
};

const changeAdminUserStatus = async (vendorId, userId, status, actor) => {
    try {
        if (isSelf(actor, userId)) {
            return common.returnResult(false, 403, 'You cannot change the status of your own account.', { reason: 'SELF_CHANGE' });
        }

        const changeStatus = status === STATUS.ACTIVE ? common.setActiveStatusToTrue : common.setActiveStatusToFalse;
        const result = await changeStatus(User, userId, actor._id, vendorId, ADMIN_USER_OPTIONS);
        if (!result.isSuccess) return result;
        await Promise.all([
            userService.clearAuthUserCache(vendorId, userId),
            status === STATUS.INACTIVE ? sessionService.revokeAllSessions(userId) : null
        ]);

        logger.logInfo(1, 0, 'Admin user status changed', { vendorId, userId, status });
        return result;
    } catch (error) {
        throw error;
    }
};

const deleteAdminUser = async (vendorId, userId, actor) => {
    try {
        if (isSelf(actor, userId)) {
            return common.returnResult(false, 403, 'You cannot delete your own account.', { reason: 'SELF_CHANGE' });
        }

        const result = await common.softDelete(User, userId, actor._id, vendorId, ADMIN_USER_OPTIONS);
        if (!result.isSuccess) return result;
        await Promise.all([
            userService.clearAuthUserCache(vendorId, userId),
            sessionService.revokeAllSessions(userId)
        ]);

        logger.logInfo(1, 0, 'Admin user deleted', { vendorId, userId });
        return common.returnResult(true, 200, 'User deleted successfully');
    } catch (error) {
        throw error;
    }
};

module.exports = {
    listAdminUsers,
    getAdminUser,
    createAdminUser,
    updateAdminUser,
    changeAdminUserStatus,
    deleteAdminUser
};
