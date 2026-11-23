const Joi = require('joi');
const { MODULE_CODES } = require('../../constants/moduleConstants');

const name = Joi.string().trim().min(2).max(100).label('Role name');
const description = Joi.string().trim().max(500).allow(null, '').label('Description');

// [{ module: 'COMPANY_SETTINGS', view: true, create: false, update: true, delete: false }]
const permissions = Joi.array()
    .items(Joi.object({
        module: Joi.string().valid(...MODULE_CODES).required().label('Module'),
        view: Joi.boolean().default(false),
        create: Joi.boolean().default(false),
        update: Joi.boolean().default(false),
        delete: Joi.boolean().default(false)
    }))
    .unique('module')
    .label('Permissions');

const createRoleSchema = Joi.object({
    name: name.required(),
    description,
    permissions: permissions.required()
});

const updateRoleSchema = Joi.object({
    name,
    description,
    permissions
}).min(1);

module.exports = {
    createRoleSchema,
    updateRoleSchema
};
