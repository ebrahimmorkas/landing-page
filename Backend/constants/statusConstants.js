// Values of the `status` field every model carries.
const STATUS = Object.freeze({
    ACTIVE: 'A',
    INACTIVE: 'I',
    DELETED: 'D'
});

const STATUS_VALUES = Object.freeze(Object.values(STATUS));

// Every status except DELETED. Used by audit.notDeleted() and by the
// partialFilterExpression of every partial index, which must be identical.
const NOT_DELETED_STATUSES = Object.freeze([STATUS.ACTIVE, STATUS.INACTIVE]);

module.exports = {
    STATUS,
    STATUS_VALUES,
    NOT_DELETED_STATUSES
};
