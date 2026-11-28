const Joi = require('joi');
const { objectId } = require('./commonValidations');
const {
    MEDIA_TYPE_VALUES,
    MEDIA_TYPE_CONFIG,
    MEDIA_LIST_DEFAULT_LIMIT,
    MEDIA_LIST_MAX_LIMIT
} = require('../../constants/mediaConstants');

const mediaType = Joi.string().valid(...MEDIA_TYPE_VALUES).required().label('Media type');
const mediaId = objectId().required().label('Media id');

// The module must be one of the media type's modules (a type may have none
// yet, e.g. videos - then every module is refused).
const checkModuleOfType = (value, helpers) => {
    try {
        const type = helpers.state.ancestors[0]?.mediaType;
        const modules = MEDIA_TYPE_CONFIG[type]?.modules;
        // An unknown media type is reported by its own rule.
        if (!modules || Object.hasOwn(modules, value)) return value;
        const allowed = Object.keys(modules);
        return helpers.message({
            custom: allowed.length
                ? `Module must be one of: ${allowed.join(', ')}`
                : `No module accepts ${type} uploads yet`
        });
    } catch (error) {
        throw error;
    }
};

// Used where the media type is in the same object (the URL params).
const moduleOfType = Joi.string().trim().max(50).required().custom(checkModuleOfType).label('Module');
// The list query: checked against the type in mediaService.listMedia.
const moduleKey = Joi.string().trim().max(50).required().label('Module');

// /api/media/:mediaType/:mediaId
const mediaTypeAndIdParamSchema = Joi.object({
    mediaType,
    mediaId
});

// /api/media/:mediaType/:module
const mediaModuleParamSchema = Joi.object({
    mediaType,
    module: moduleOfType
});

// /api/media/:mediaType/:module/:mediaId
const mediaModuleAndIdParamSchema = Joi.object({
    mediaType,
    module: moduleOfType,
    mediaId
});

// /api/media/:mediaType (the type only; the module is in the query)
const mediaTypeParamSchema = Joi.object({
    mediaType
});

// GET /api/media/image?module=companyLogo&page=1&limit=20
// The media type is in the URL (mediaTypeParamSchema), so mediaService.listMedia
// checks that the module belongs to it.
const listMediaQuerySchema = Joi.object({
    module: moduleKey,
    page: Joi.number().integer().min(1).max(100000).default(1).label('Page'),
    limit: Joi.number().integer().min(1).max(MEDIA_LIST_MAX_LIMIT).default(MEDIA_LIST_DEFAULT_LIMIT).label('Limit')
});

module.exports = {
    mediaTypeParamSchema,
    mediaTypeAndIdParamSchema,
    mediaModuleParamSchema,
    mediaModuleAndIdParamSchema,
    listMediaQuerySchema
};
