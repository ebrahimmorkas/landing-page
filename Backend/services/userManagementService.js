const User = require('../models/User');
const RoleMaster = require('../models/RoleMaster');
const sessionService = require('./sessionService');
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

const isDuplicateKeyError = (error) => {
    try {
        return error?.code === 11000;
    } catch (err) {
        throw err;
    }
};

const adminUserFilter = (vendorId) => {
    try {
        return { vendorId, role: USER_ROLES.VENDOR, isOwner: { $ne: true }, ...audit.notDeleted() };
    } catch (error) {
        throw error;
    }
};

// The role must be an ACTIVE role of this vendor, and a non-owner can only
// assign a role that grants no more than they have.
const validateAssignableRole = async (vendorId, roleId, actor, vendorConfig) => {
    try {
        const role = await RoleMaster.findOne({ _id: roleId, vendorId, status: STATUS.ACTIVE }).lean();
        if (!role) {
            return common.returnResult(false, 400, 'The selected role does not exist or is inactive.');
        }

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

const listAdminUsers = async (vendorId) => {
    try {
        const users = await User.find(adminUserFilter(vendorId))
            .select(ADMIN_USER_FIELDS)
            .populate('roleId', 'name status')
            .sort({ createdAt: -1 })
            .lean();
        return common.returnResult(true, 200, 'Users fetched successfully', { users });
    } catch (error) {
        throw error;
    }
};

const getAdminUser = async (vendorId, userId) => {
    try {
        const user = await User.findOne({ _id: userId, ...adminUserFilter(vendorId) })
            .select(ADMIN_USER_FIELDS)
            .populate('roleId', 'name status')
            .lean();
        if (!user) {
            return common.returnResult(false, 404, 'User not found');
        }
        return common.returnResult(true, 200, 'User fetched successfully', { user });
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
        if (isDuplicateKeyError(error)) return common.returnResult(false, 409, EMAIL_OR_PHONE_TAKEN);
        throw error;
    }
};

// Applies $set to one of the vendor's admin users.
const applyUpdate = async (vendorId, userId, set) => {
    try {
        return await User.findOneAndUpdate(
            { _id: userId, ...adminUserFilter(vendorId) },
            { $set: set },
            { returnDocument: 'after', runValidators: true }
        ).select(ADMIN_USER_FIELDS).lean();
    } catch (error) {
        throw error;
    }
};

const updateAdminUser = async (vendorId, userId, data, actor, vendorConfig) => {
    try {
        if (isSelf(actor, userId) && (data.roleId !== undefined || data.password !== undefined)) {
            return common.returnResult(false, 403, 'You cannot change your own role or password here.', { reason: 'SELF_CHANGE' });
        }

        const set = { ...audit.updateAudit(actor._id) };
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

        const updated = await applyUpdate(vendorId, userId, set);
        if (!updated) {
            return common.returnResult(false, 404, 'User not found');
        }
        // A new password ends every existing login of that user.
        if (data.password !== undefined) await sessionService.revokeAllSessions(userId);

        logger.logInfo(1, 0, 'Admin user updated', { vendorId, userId });
        return common.returnResult(true, 200, 'User updated successfully', { user: updated });
    } catch (error) {
        if (isDuplicateKeyError(error)) return common.returnResult(false, 409, EMAIL_OR_PHONE_TAKEN);
        throw error;
    }
};

const changeAdminUserStatus = async (vendorId, userId, status, actor) => {
    try {
        if (isSelf(actor, userId)) {
            return common.returnResult(false, 403, 'You cannot change the status of your own account.', { reason: 'SELF_CHANGE' });
        }

        const updated = await applyUpdate(vendorId, userId, audit.statusChangeAudit(status, actor._id));
        if (!updated) {
            return common.returnResult(false, 404, 'User not found');
        }
        if (status === STATUS.INACTIVE) await sessionService.revokeAllSessions(userId);

        logger.logInfo(1, 0, 'Admin user status changed', { vendorId, userId, status });
        return common.returnResult(true, 200, 'User status updated successfully', { user: updated });
    } catch (error) {
        throw error;
    }
};

const deleteAdminUser = async (vendorId, userId, actor) => {
    try {
        if (isSelf(actor, userId)) {
            return common.returnResult(false, 403, 'You cannot delete your own account.', { reason: 'SELF_CHANGE' });
        }

        const updated = await applyUpdate(vendorId, userId, audit.deleteAudit(actor._id));
        if (!updated) {
            return common.returnResult(false, 404, 'User not found');
        }
        await sessionService.revokeAllSessions(userId);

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
