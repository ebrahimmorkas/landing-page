const { STATUS, NOT_DELETED_STATUSES } = require('../constants/statusConstants');

// The user performing the action (set by the authenticate middleware), or
// null when there is no logged-in user (e.g. a visitor registering).
const getActorId = (req) => {
    try {
        return req?.user?._id || null;
    } catch (error) {
        throw error;
    }
};

const createAudit = (actorId) => {
    try {
        return {
            status: STATUS.ACTIVE,
            createdBy: actorId,
            updatedBy: actorId,
            activeMarkedBy: actorId,
            activeMarkedDate: new Date()
        };
    } catch (error) {
        throw error;
    }
};

const updateAudit = (actorId) => {
    try {
        return { updatedBy: actorId };
    } catch (error) {
        throw error;
    }
};

// Only ACTIVE <-> INACTIVE. Deleting goes through deleteAudit().
const statusChangeAudit = (status, actorId) => {
    try {
        const now = new Date();
        if (status === STATUS.ACTIVE) {
            return { status, updatedBy: actorId, activeMarkedBy: actorId, activeMarkedDate: now };
        }
        return { status, updatedBy: actorId, inActiveMarkedBy: actorId, inActiveMarkedDate: now };
    } catch (error) {
        throw error;
    }
};

const deleteAudit = (actorId) => {
    try {
        return {
            status: STATUS.DELETED,
            updatedBy: actorId,
            deletedBy: actorId,
            deletedDate: new Date()
        };
    } catch (error) {
        throw error;
    }
};

// Query filter for "every record that isn't soft-deleted". Written as $in (not
// $ne: 'D') on purpose: it is the exact condition of the partial indexes
// (partialFilterExpression: { status: { $in: ['A', 'I'] } }), and MongoDB only
// uses a partial index when the query contains that same condition.
const notDeleted = () => {
    try {
        return { status: { $in: NOT_DELETED_STATUSES } };
    } catch (error) {
        throw error;
    }
};

module.exports = {
    getActorId,
    createAudit,
    updateAudit,
    statusChangeAudit,
    deleteAudit,
    notDeleted
};
