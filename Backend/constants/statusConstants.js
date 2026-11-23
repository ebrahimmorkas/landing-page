// Values of the `status` field every model carries.
const STATUS = Object.freeze({
    ACTIVE: 'A',
    INACTIVE: 'I',
    DELETED: 'D'
});

const STATUS_VALUES = Object.freeze(Object.values(STATUS));

module.exports = {
    STATUS,
    STATUS_VALUES
};
