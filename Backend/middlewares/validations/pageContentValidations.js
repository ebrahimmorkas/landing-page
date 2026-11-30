const Joi = require('joi');
const { objectId, link } = require('./commonValidations');
const {
    LAYOUT_COMPONENTS,
    CONTENT_COMPONENT_KEYS,
    NODE_ID_PATTERN,
    PAGE_CONTENT_LIMITS: LIMITS
} = require('../../constants/layoutConstants');

// /api/page-content/:nodeId - the id of a node in the vendor's layout.
const nodeIdParamSchema = Joi.object({
    nodeId: Joi.string().pattern(NODE_ID_PATTERN).required().label('Section id')
        .messages({ 'string.pattern.base': 'Section id is not valid' })
});

// An image uploaded to /api/media/image/pageContentImage, or null for none.
// That it is the vendor's active upload is checked in pageContentService.
const image = objectId().allow(null).default(null).label('Image');

// What the vendor enters per component. Text is plain text (the website
// never renders it as HTML). Which fields are required depends on the
// node's design (a heading is required only when the design shows it), so
// that is checked in pageContentService.
const CONTENT_SCHEMAS = Object.freeze({
    [LAYOUT_COMPONENTS.HERO.key]: Joi.object({
        heading: Joi.string().trim().max(LIMITS.HERO_HEADING_MAX).allow('').default('').label('Heading'),
        subheading: Joi.string().trim().max(LIMITS.HERO_SUBHEADING_MAX).allow('').default('').label('Subheading'),
        image: image.label('Image'),
        buttons: Joi.array().items(link('Button')).max(LIMITS.HERO_BUTTONS_MAX).default([]).label('Buttons')
    }),
    [LAYOUT_COMPONENTS.CARD.key]: Joi.object({
        title: Joi.string().trim().max(LIMITS.CARD_TITLE_MAX).allow('').default('').label('Title'),
        description: Joi.string().trim().max(LIMITS.CARD_DESCRIPTION_MAX).allow('').default('').label('Description'),
        image,
        button: link('Button').allow(null).default(null)
    }),
    [LAYOUT_COMPONENTS.SIDEBAR.key]: Joi.object({
        text: Joi.string().trim().max(LIMITS.SIDEBAR_TEXT_MAX).allow('').default('').label('Text')
    })
});

// PUT /api/page-content/:nodeId. `component` must be the node's component
// in the layout (checked in the service); it picks the rules for `data`.
const saveContentSchema = Joi.object({
    component: Joi.string().valid(...CONTENT_COMPONENT_KEYS).required().label('Component'),
    data: Joi.when('component', {
        switch: CONTENT_COMPONENT_KEYS.map((key) => ({ is: key, then: CONTENT_SCHEMAS[key].required() })),
        otherwise: Joi.forbidden()
    }).label('Content')
});

module.exports = {
    nodeIdParamSchema,
    saveContentSchema
};
