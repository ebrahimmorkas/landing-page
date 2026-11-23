const Joi = require('joi');
const { objectId, personName, email, phone, password } = require('./commonValidations');

// Admin-panel users the vendor creates (Users module).
const createAdminUserSchema = Joi.object({
    name: personName.required(),
    email: email.required(),
    phone: phone.allow(null, ''),
    password: password.required(),
    roleId: objectId().required().label('Role')
});

// Email can't be changed (it's the login). A new password ends the user's
// current sessions.
const updateAdminUserSchema = Joi.object({
    name: personName,
    phone: phone.allow(null, ''),
    password,
    roleId: objectId().label('Role')
}).min(1);

module.exports = {
    createAdminUserSchema,
    updateAdminUserSchema
};
