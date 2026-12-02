const Joi = require('joi');
const layoutTree = require('./layoutTree');
const { link } = require('../middlewares/validations/commonValidations');
const {
    LAYOUT_NODE_TYPES,
    LAYOUT_NODE_TYPE_VALUES,
    LAYOUT_COMPONENT_KEYS,
    COMPONENTS_BY_KEY,
    HERO_HEIGHTS,
    LAYOUT_GAPS,
    LAYOUT_PADDINGS,
    THEME_COLOR_TOKENS,
    FONT_FAMILIES,
    NAVIGATION_MENUS,
    LAYOUT_LIMITS,
    NODE_ID_PATTERN,
    PAGE_PATH_PATTERN,
    PAGE_KEY_PATTERN,
    COLOR_NAME_PATTERN,
    HEX_COLOR_PATTERN,
    INTERNAL_LINK_PATTERN,
    SIZE_PERCENT_PATTERN
} = require('../constants/layoutConstants');
const {
    DESIGN_NODE_TYPES,
    DESIGN_NODE_TYPE_VALUES,
    CONTAINER_ALIGNS,
    CONTAINER_JUSTIFIES,
    CONTAINER_BORDERS,
    HIDE_ON,
    MAX_GRID_COLUMNS,
    PART_ALIGNS,
    TEXT_SIZES,
    IMAGE_RATIOS,
    IMAGE_FITS,
    LOGO_SIZES,
    BUTTON_STYLES,
    LINK_STYLES,
    DIRECTIONS,
    ITEM_STYLES,
    PART_HEADING_MAX,
    PART_KIND_OPTIONS,
    COMMON_PART_OPTIONS,
    COMPONENT_PARTS,
    DESIGN_COMPONENT_KEYS,
    COMPONENT_PROP_DEFAULTS,
    DESIGN_LIMITS,
    DESIGN_NAME_PATTERN,
    BUILT_IN_DESIGNS
} = require('../constants/componentDesignConstants');
const {
    ENTRANCE_ANIMATIONS,
    ANIMATION_NONE,
    HOVER_EFFECTS,
    ANIMATION_SPEEDS,
    PAGE_TRANSITIONS,
    NAVBAR_SCROLL_EFFECTS,
    BANNER_TRANSITIONS,
    ANNOUNCEMENT_MODES,
    ANIMATION_LIMITS,
    ENTRANCE_DEFAULT_COMPONENTS,
    HOVER_DEFAULT_COMPONENTS
} = require('../constants/animationConstants');

// Checks a complete layout (after the template merge in
// scripts/lib/layoutFile.js) before `npm run apply-layout` saves it, and
// resolves every component node: node.design = its complete design tree
// (inline, named, the layout's default for the component, or the built-in
// one), node.props = every option with its value, and node.animate /
// node.hover = the node's animations (its own, or the theme's for components
// of ENTRANCE_DEFAULT_COMPONENTS / HOVER_DEFAULT_COMPONENTS; left out = none). LayoutMaster has no
// routes, so this is the only gate in front of it: a layout that passes here
// can always be drawn by the website.
//
// validateLayout(layout) -> { errors: [string], warnings: [string], layout }
// `layout` is the normalised, resolved copy to save (without `designs`).

const JOI_OPTIONS = { abortEarly: false, errors: { wrap: { label: false } } };
const LAYOUT_CONTAINER_TYPES = [LAYOUT_NODE_TYPES.ROW, LAYOUT_NODE_TYPES.COLUMN, LAYOUT_NODE_TYPES.GRID];
const DESIGN_CONTAINER_TYPES = [DESIGN_NODE_TYPES.ROW, DESIGN_NODE_TYPES.COLUMN, DESIGN_NODE_TYPES.GRID];

// ---------------------------------------------------------------------------
// Schemas (one node at a time; children are checked one by one)
// ---------------------------------------------------------------------------

// Only on the given node types.
const onlyFor = (types, schema) => {
    try {
        return Joi.when('type', { is: Joi.valid(...types), then: schema, otherwise: Joi.forbidden() });
    } catch (error) {
        throw error;
    }
};

// Width inside a row: a share (1-12) or a fixed percentage ('25%').
const sizeSchema = Joi.alternatives().try(
    Joi.number().integer().min(1).max(LAYOUT_LIMITS.MAX_SIZE_SHARE),
    Joi.string().pattern(SIZE_PERCENT_PATTERN)
).label('size').messages({ 'alternatives.match': `size must be a whole number 1-${LAYOUT_LIMITS.MAX_SIZE_SHARE} or a percentage such as "25%"` });

// Colour overrides for a node and its children: colour name -> hex or another colour name.
const colorsSchema = Joi.object().pattern(
    Joi.string().pattern(COLOR_NAME_PATTERN),
    Joi.alternatives().try(Joi.string().pattern(HEX_COLOR_PATTERN), Joi.string().pattern(COLOR_NAME_PATTERN))
).label('colors');

// Options shared by page layout containers and design containers.
const containerFields = (types, rowType, gridType, maxChildren) => {
    try {
        return {
            children: onlyFor(types, Joi.array().items(Joi.object().unknown(true)).min(1).max(maxChildren).required()).label('children'),
            gap: onlyFor(types, Joi.string().valid(...LAYOUT_GAPS)).label('gap'),
            padding: onlyFor(types, Joi.string().valid(...LAYOUT_PADDINGS)).label('padding'),
            justify: onlyFor(types, Joi.string().valid(...CONTAINER_JUSTIFIES)).label('justify'),
            border: onlyFor(types, Joi.string().valid(...CONTAINER_BORDERS)).label('border'),
            // false = a row stays side by side on phones too.
            stack: onlyFor([rowType], Joi.boolean().strict()).label('stack'),
            columns: onlyFor([gridType], Joi.number().integer().min(1).max(MAX_GRID_COLUMNS).required()).label('columns'),
            size: sizeSchema,
            colors: colorsSchema,
            hideOn: Joi.string().valid(...HIDE_ON).label('hideOn')
        };
    } catch (error) {
        throw error;
    }
};

// Every option a component node may carry; which component takes which is
// checked against COMPONENT_PROP_DEFAULTS.
const propsSchema = Joi.object({
    sticky: Joi.boolean().strict(),
    contained: Joi.boolean().strict(),
    height: Joi.string().valid(...HERO_HEIGHTS),
    padding: Joi.string().valid(...LAYOUT_PADDINGS),
    border: Joi.boolean().strict(),
    shadow: Joi.boolean().strict(),
    rounded: Joi.boolean().strict(),
    onScroll: Joi.string().valid(...NAVBAR_SCROLL_EFFECTS),
    transition: Joi.string().valid(...BANNER_TRANSITIONS),
    interval: Joi.number().integer().min(ANIMATION_LIMITS.MIN_BANNER_INTERVAL_SECONDS).max(ANIMATION_LIMITS.MAX_BANNER_INTERVAL_SECONDS),
    mode: Joi.string().valid(...ANNOUNCEMENT_MODES)
}).label('props');

// Entrance animation: "none", or { type, speed, delay, stagger }.
// stagger (containers only): the children appear one after another.
const animateSchema = Joi.alternatives().try(
    Joi.string().valid(ANIMATION_NONE),
    Joi.object({
        type: Joi.string().valid(...ENTRANCE_ANIMATIONS).required().label('animate.type'),
        speed: Joi.string().valid(...ANIMATION_SPEEDS).label('animate.speed'),
        delay: Joi.number().integer().min(0).max(ANIMATION_LIMITS.MAX_DELAY_MS).label('animate.delay'),
        stagger: Joi.boolean().strict().label('animate.stagger')
    })
).label('animate').messages({
    // Plain words only: Joi reads curly brackets in a message as a template.
    'alternatives.match': `animate must be "none" or an object with "type" (one of ${ENTRANCE_ANIMATIONS.join(', ')}) and optional "speed", "delay" (0-${ANIMATION_LIMITS.MAX_DELAY_MS} ms) and "stagger"`
});

const layoutNodeSchema = Joi.object({
    id: Joi.string().pattern(NODE_ID_PATTERN).required().label('id')
        .messages({ 'string.pattern.base': 'id must start with a letter and use only letters, digits, - and _ (max 50)' }),
    type: Joi.string().valid(...LAYOUT_NODE_TYPE_VALUES).required().label('type'),
    component: onlyFor([LAYOUT_NODE_TYPES.COMPONENT], Joi.string().valid(...LAYOUT_COMPONENT_KEYS).required()).label('component'),
    ...containerFields(LAYOUT_CONTAINER_TYPES, LAYOUT_NODE_TYPES.ROW, LAYOUT_NODE_TYPES.GRID, LAYOUT_LIMITS.MAX_CHILDREN),
    align: onlyFor(LAYOUT_CONTAINER_TYPES, Joi.string().valid(...CONTAINER_ALIGNS)).label('align'),
    // true = the children stay within a centred maximum width on wide screens.
    contained: onlyFor(LAYOUT_CONTAINER_TYPES, Joi.boolean().strict()).label('contained'),
    props: onlyFor([LAYOUT_NODE_TYPES.COMPONENT], propsSchema),
    animate: Joi.when('type', { is: LAYOUT_NODE_TYPES.OUTLET, then: Joi.forbidden(), otherwise: animateSchema }),
    hover: onlyFor([LAYOUT_NODE_TYPES.COMPONENT], Joi.string().valid(...HOVER_EFFECTS)).label('hover'),
    // The layout inside the component: a named design of `designs`, or a design tree.
    design: onlyFor([LAYOUT_NODE_TYPES.COMPONENT], Joi.alternatives().try(
        Joi.string().pattern(DESIGN_NAME_PATTERN),
        Joi.object().unknown(true)
    )).label('design').messages({ 'alternatives.match': 'design must be the name of a design in "designs" or a design tree' })
});

const designNodeSchema = Joi.object({
    type: Joi.string().valid(...DESIGN_NODE_TYPE_VALUES).required().label('type'),
    part: onlyFor([DESIGN_NODE_TYPES.PART], Joi.string().required()).label('part'),
    animate: animateSchema,
    ...containerFields(DESIGN_CONTAINER_TYPES, DESIGN_NODE_TYPES.ROW, DESIGN_NODE_TYPES.GRID, DESIGN_LIMITS.MAX_CHILDREN),
    // Containers: cross-axis alignment of the children. Parts: left / center / right.
    align: Joi.when('type', {
        is: DESIGN_NODE_TYPES.PART,
        then: Joi.string().valid(...PART_ALIGNS),
        otherwise: Joi.string().valid(...CONTAINER_ALIGNS)
    }).label('align'),
    // Part options (which part takes which: PART_KIND_OPTIONS).
    textSize: onlyFor([DESIGN_NODE_TYPES.PART], Joi.string().valid(...TEXT_SIZES)).label('textSize'),
    ratio: onlyFor([DESIGN_NODE_TYPES.PART], Joi.string().valid(...IMAGE_RATIOS)).label('ratio'),
    fit: onlyFor([DESIGN_NODE_TYPES.PART], Joi.string().valid(...IMAGE_FITS)).label('fit'),
    rounded: onlyFor([DESIGN_NODE_TYPES.PART], Joi.boolean().strict()).label('rounded'),
    logoSize: onlyFor([DESIGN_NODE_TYPES.PART], Joi.string().valid(...LOGO_SIZES)).label('logoSize'),
    buttonStyle: onlyFor([DESIGN_NODE_TYPES.PART], Joi.string().valid(...BUTTON_STYLES)).label('buttonStyle'),
    linkStyle: onlyFor([DESIGN_NODE_TYPES.PART], Joi.string().valid(...LINK_STYLES)).label('linkStyle'),
    direction: onlyFor([DESIGN_NODE_TYPES.PART], Joi.string().valid(...DIRECTIONS)).label('direction'),
    itemStyle: onlyFor([DESIGN_NODE_TYPES.PART], Joi.string().valid(...ITEM_STYLES)).label('itemStyle'),
    showLabel: onlyFor([DESIGN_NODE_TYPES.PART], Joi.boolean().strict()).label('showLabel'),
    heading: onlyFor([DESIGN_NODE_TYPES.PART], Joi.string().trim().min(1).max(PART_HEADING_MAX)).label('heading')
});

const pageSchema = Joi.object({
    key: Joi.string().pattern(PAGE_KEY_PATTERN).required().label('page key')
        .messages({ 'string.pattern.base': 'page key must start with a lowercase letter and use only letters and digits (max 30)' }),
    path: Joi.string().pattern(PAGE_PATH_PATTERN).required().label('path')
        .messages({ 'string.pattern.base': 'path must look like "/", "/about" or "/services/web-design" (lowercase, digits and -)' }),
    title: Joi.string().trim().min(1).max(LAYOUT_LIMITS.PAGE_TITLE_MAX).required().label('title'),
    description: Joi.string().trim().max(LAYOUT_LIMITS.PAGE_DESCRIPTION_MAX).allow('').default('').label('description'),
    hideShell: Joi.array().items(Joi.string().pattern(NODE_ID_PATTERN)).unique().default([]).label('hideShell'),
    tree: Joi.object().unknown(true).required().label('tree')
});

const namedDesignSchema = Joi.object({
    component: Joi.string().valid(...DESIGN_COMPONENT_KEYS).required().label('component'),
    // true = every node of this component without its own design uses it.
    default: Joi.boolean().strict().default(false).label('default'),
    // Component options for the nodes using it (a node's own props win).
    props: Joi.object().unknown(true).default({}).label('props'),
    tree: Joi.object().unknown(true).required().label('tree')
});

const layoutSchema = Joi.object({
    template: Joi.string().trim().max(LAYOUT_LIMITS.TEMPLATE_NAME_MAX).allow(null).default(null).label('template'),
    theme: Joi.object({
        colors: Joi.object(
            Object.fromEntries(THEME_COLOR_TOKENS.map((token) => [token, Joi.string().pattern(HEX_COLOR_PATTERN).required().label(`theme.colors.${token}`)]))
        ).pattern(Joi.string().pattern(COLOR_NAME_PATTERN), Joi.string().pattern(HEX_COLOR_PATTERN))
            .required().label('theme.colors')
            .messages({ 'string.pattern.base': '{#label} must be a hex colour such as "#1E40AF"' }),
        fonts: Joi.object({
            heading: Joi.string().valid(...FONT_FAMILIES).required().label('theme.fonts.heading'),
            body: Joi.string().valid(...FONT_FAMILIES).required().label('theme.fonts.body')
        }).required(),
        animation: Joi.object({
            entrance: Joi.string().valid(...ENTRANCE_ANIMATIONS).required().label('theme.animation.entrance'),
            hover: Joi.string().valid(...HOVER_EFFECTS).required().label('theme.animation.hover'),
            speed: Joi.string().valid(...ANIMATION_SPEEDS).required().label('theme.animation.speed'),
            pageTransition: Joi.string().valid(...PAGE_TRANSITIONS).required().label('theme.animation.pageTransition')
        }).required()
    }).required(),
    designs: Joi.object().pattern(Joi.string().pattern(DESIGN_NAME_PATTERN), namedDesignSchema)
        .max(DESIGN_LIMITS.MAX_DESIGNS).default({}).label('designs')
        .messages({ 'object.unknown': 'designs: a design name must start with a letter and use only letters and digits (max 30)' }),
    shell: Joi.object().unknown(true).required().label('shell'),
    pages: Joi.array().items(pageSchema).min(1).max(LAYOUT_LIMITS.MAX_PAGES).required().label('pages'),
    navigation: Joi.object(Object.fromEntries(NAVIGATION_MENUS.map((menu) => [
        menu,
        Joi.array().items(link('Link')).max(LAYOUT_LIMITS.MAX_LINKS_PER_MENU).default([]).label(`navigation.${menu}`)
    ]))).default().label('navigation')
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// "navigation.navbar.2.href: Link address must be ..." - the path tells the
// platform owner exactly where in the file the problem is.
const describe = (error) => {
    try {
        return error.details.map((detail) => {
            const message = detail.message.replace(/"/g, '');
            const where = detail.path.join('.');
            return where && !message.startsWith(where) ? `${where}: ${message}` : message;
        });
    } catch (err) {
        throw err;
    }
};

const checkColors = (colors, label, colorNames, errors) => {
    try {
        for (const [token, value] of Object.entries(colors || {})) {
            if (!colorNames.has(token)) errors.push(`${label}: colors.${token} is not a colour of the theme.`);
            if (!HEX_COLOR_PATTERN.test(value) && !colorNames.has(value)) {
                errors.push(`${label}: colors.${token} = "${value}" is neither a hex colour nor a colour of the theme.`);
            }
        }
    } catch (error) {
        throw error;
    }
};

// A component's options must be ones it takes.
const checkProps = (component, props, label, errors) => {
    try {
        const { error } = propsSchema.validate(props, JOI_OPTIONS);
        if (error) {
            describe(error).forEach((message) => errors.push(`${label}: ${message}`));
            return;
        }
        const allowed = Object.keys(COMPONENT_PROP_DEFAULTS[component] || {});
        Object.keys(props || {})
            .filter((prop) => !allowed.includes(prop))
            .forEach((prop) => errors.push(`${label}: ${component} has no option "${prop}" (allowed: ${allowed.join(', ') || 'none'}).`));
    } catch (error) {
        throw error;
    }
};

const countDesignNodes = (tree) => {
    try {
        let count = 0;
        const stack = [tree];
        while (stack.length > 0) {
            const node = stack.pop();
            count += 1;
            if (Array.isArray(node?.children)) stack.push(...node.children);
        }
        return count;
    } catch (error) {
        throw error;
    }
};

// A node's entrance animation, complete ({ type, speed, delay[, stagger] }),
// or null for none. `fallback` = the theme's entrance for components that
// take it when the node gives none.
const normalizeAnimate = (animate, { animation, isContainer, fallback, label, errors }) => {
    try {
        if (animate === ANIMATION_NONE) return null;
        if (animate === undefined) {
            return fallback && fallback !== ANIMATION_NONE ? { type: fallback, speed: animation.speed, delay: 0 } : null;
        }
        if (animate.stagger !== undefined && !isContainer) errors.push(`${label}: animate.stagger is only for rows, columns and grids.`);
        if (animate.type === ANIMATION_NONE) {
            // No animation of its own, but its children may still appear one after another.
            return animate.stagger ? { type: ANIMATION_NONE, speed: animate.speed || animation.speed, delay: 0, stagger: true } : null;
        }
        const result = { type: animate.type, speed: animate.speed || animation.speed, delay: animate.delay || 0 };
        if (animate.stagger) result.stagger = true;
        return result;
    } catch (error) {
        throw error;
    }
};

// A copy of node with key = value, or without the key when value is null.
const withOptional = (node, key, value) => {
    try {
        const copy = { ...node };
        if (value === null || value === undefined) delete copy[key];
        else copy[key] = value;
        return copy;
    } catch (error) {
        throw error;
    }
};

// ---------------------------------------------------------------------------
// Designs (the layout inside a component)
// ---------------------------------------------------------------------------

// Checks one design tree of `component`; returns the normalised tree.
const normalizeDesign = (root, component, label, colorNames, errors, animation) => {
    try {
        const parts = COMPONENT_PARTS[component];
        const usedParts = new Set();
        let count = 0;

        const visit = (node, depth, path) => {
            try {
                count += 1;
                if (count > DESIGN_LIMITS.MAX_NODES) {
                    if (count === DESIGN_LIMITS.MAX_NODES + 1) errors.push(`${label}: a design may have at most ${DESIGN_LIMITS.MAX_NODES} nodes.`);
                    return null;
                }
                const where = `${path} > ${node?.type === DESIGN_NODE_TYPES.PART ? `part ${node.part}` : node?.type || '(no type)'}`;
                const { error, value } = designNodeSchema.validate(node, JOI_OPTIONS);
                if (error) {
                    describe(error).forEach((message) => errors.push(`${where}: ${message}`));
                    return null;
                }
                checkColors(value.colors, where, colorNames, errors);
                const isContainer = value.type !== DESIGN_NODE_TYPES.PART;
                const resolved = withOptional(value, 'animate', normalizeAnimate(value.animate, { animation, isContainer, fallback: null, label: where, errors }));

                if (!isContainer) {
                    const kind = parts[value.part];
                    if (!kind) {
                        errors.push(`${where}: ${component} has no part "${value.part}" (parts: ${Object.keys(parts).join(', ')}).`);
                        return null;
                    }
                    if (usedParts.has(value.part)) errors.push(`${where}: part "${value.part}" is placed more than once.`);
                    usedParts.add(value.part);
                    const allowed = [...COMMON_PART_OPTIONS, ...PART_KIND_OPTIONS[kind]];
                    Object.keys(value)
                        .filter((option) => !['type', 'part', 'animate'].includes(option) && !allowed.includes(option))
                        .forEach((option) => errors.push(`${where}: part "${value.part}" has no option "${option}" (allowed: ${allowed.join(', ')}, animate).`));
                    return resolved;
                }

                if (depth >= DESIGN_LIMITS.MAX_DEPTH) {
                    errors.push(`${where}: nested deeper than ${DESIGN_LIMITS.MAX_DEPTH} levels.`);
                    return null;
                }
                return { ...resolved, children: value.children.map((child) => visit(child, depth + 1, where)) };
            } catch (error) {
                throw error;
            }
        };

        return visit(root, 1, label);
    } catch (error) {
        throw error;
    }
};

// The layout's named designs, checked: Map(name -> { component, default, props, tree }).
const normalizeNamedDesigns = (designs, colorNames, errors, animation) => {
    try {
        const named = new Map();
        const defaults = new Map();
        for (const [name, entry] of Object.entries(designs)) {
            const label = `designs.${name}`;
            checkProps(entry.component, entry.props, `${label}.props`, errors);
            const tree = normalizeDesign(entry.tree, entry.component, `${label}.tree`, colorNames, errors, animation);
            named.set(name, { ...entry, tree, nodeCount: tree ? countDesignNodes(tree) : 0 });
            if (entry.default) {
                if (defaults.has(entry.component)) {
                    errors.push(`${label}: "${defaults.get(entry.component)}" is already the default design of ${entry.component}.`);
                } else {
                    defaults.set(entry.component, name);
                }
            }
        }
        return { named, defaults };
    } catch (error) {
        throw error;
    }
};

// ---------------------------------------------------------------------------
// Page layout trees
// ---------------------------------------------------------------------------

// Checks and resolves one tree. `where` names it in messages ('shell',
// 'page "about"'). Returns { tree, count, outlets }.
const normalizeTree = (root, where, context) => {
    try {
        const { seenIds, colorNames, designs, errors, animation } = context;
        let count = 0;
        let outlets = 0;

        const resolveComponent = (node, label) => {
            try {
                const { component } = node;
                const props = node.props || {};
                checkProps(component, props, label, errors);

                let entry = null;
                let tree = null;
                if (typeof node.design === 'string') {
                    entry = designs.named.get(node.design) || null;
                    if (!entry) errors.push(`${label}: design "${node.design}" is not in "designs".`);
                    else if (entry.component !== component) errors.push(`${label}: design "${node.design}" is a ${entry.component} design, not a ${component} one.`);
                    else context.usedDesigns.add(node.design);
                } else if (node.design) {
                    if (!COMPONENT_PARTS[component]) errors.push(`${label}: ${component} has no parts, so it takes no design.`);
                    else tree = normalizeDesign(node.design, component, `${label} > design`, colorNames, errors, animation);
                }
                if (!entry && !tree && designs.defaults.has(component)) {
                    const name = designs.defaults.get(component);
                    entry = designs.named.get(name);
                    context.usedDesigns.add(name);
                }

                const resolved = { ...node, props: { ...COMPONENT_PROP_DEFAULTS[component], ...(entry?.props || {}), ...props } };
                const hover = node.hover || (HOVER_DEFAULT_COMPONENTS.includes(component) ? animation.hover : ANIMATION_NONE);
                if (hover === ANIMATION_NONE) delete resolved.hover;
                else resolved.hover = hover;
                if (COMPONENT_PARTS[component]) {
                    resolved.design = tree || entry?.tree || BUILT_IN_DESIGNS[component];
                    context.designNodes += tree ? countDesignNodes(tree) : (entry?.nodeCount || countDesignNodes(resolved.design));
                } else {
                    delete resolved.design;
                }
                return resolved;
            } catch (error) {
                throw error;
            }
        };

        const visit = (node, depth, path) => {
            try {
                count += 1;
                if (count > LAYOUT_LIMITS.MAX_NODES) {
                    if (count === LAYOUT_LIMITS.MAX_NODES + 1) errors.push(`${where}: more than ${LAYOUT_LIMITS.MAX_NODES} nodes.`);
                    return null;
                }
                const label = `${path} > ${node?.id || '(no id)'}`;
                const { error, value } = layoutNodeSchema.validate(node, JOI_OPTIONS);
                if (error) {
                    describe(error).forEach((message) => errors.push(`${label}: ${message}`));
                    return null;
                }

                if (seenIds.has(value.id)) errors.push(`${label}: id "${value.id}" is used more than once (ids must be unique across the shell and every page).`);
                seenIds.add(value.id);
                checkColors(value.colors, label, colorNames, errors);

                if (value.type === LAYOUT_NODE_TYPES.OUTLET) {
                    outlets += 1;
                    return value;
                }
                const isContainer = layoutTree.isContainer(value);
                const fallback = value.type === LAYOUT_NODE_TYPES.COMPONENT && ENTRANCE_DEFAULT_COMPONENTS.includes(value.component)
                    ? animation.entrance
                    : null;
                const animated = withOptional(value, 'animate', normalizeAnimate(value.animate, { animation, isContainer, fallback, label, errors }));
                if (value.type === LAYOUT_NODE_TYPES.COMPONENT) return resolveComponent(animated, label);
                if (!isContainer) return animated;

                if (depth >= LAYOUT_LIMITS.MAX_DEPTH) {
                    errors.push(`${label}: nested deeper than ${LAYOUT_LIMITS.MAX_DEPTH} levels.`);
                    return value;
                }
                return { ...animated, children: value.children.map((child) => visit(child, depth + 1, label)) };
            } catch (error) {
                throw error;
            }
        };

        const tree = visit(root, 1, where);
        return { tree, count, outlets };
    } catch (error) {
        throw error;
    }
};

const checkLinks = (links, where, linkTargets, errors) => {
    try {
        for (const item of links) {
            if (INTERNAL_LINK_PATTERN.test(item.href) && !layoutTree.isInternalLinkValid(item.href, linkTargets, null)) {
                errors.push(`${where}: "${item.label}" -> "${item.href}" is not a page / section of this layout.`);
            }
        }
    } catch (error) {
        throw error;
    }
};

// ---------------------------------------------------------------------------

const validateLayout = (input) => {
    try {
        const errors = [];
        const warnings = [];

        const { error, value } = layoutSchema.validate(input, { ...JOI_OPTIONS, stripUnknown: true });
        if (error) return { errors: describe(error), warnings, layout: null };
        const { designs: rawDesigns, ...layout } = value;

        const extraColors = Object.keys(layout.theme.colors).filter((name) => !THEME_COLOR_TOKENS.includes(name));
        if (extraColors.length > LAYOUT_LIMITS.MAX_EXTRA_COLORS) {
            errors.push(`theme.colors: at most ${LAYOUT_LIMITS.MAX_EXTRA_COLORS} extra colours (found ${extraColors.length}).`);
        }
        const colorNames = new Set(Object.keys(layout.theme.colors));

        // Named designs first: the trees refer to them.
        const treeErrors = [];
        const animation = layout.theme.animation;
        const designs = normalizeNamedDesigns(rawDesigns, colorNames, treeErrors, animation);

        // Trees
        const seenIds = new Set();
        const context = { seenIds, colorNames, designs, animation, errors: treeErrors, usedDesigns: new Set(), designNodes: 0 };
        const shell = normalizeTree(layout.shell, 'shell', context);
        if (shell.outlets !== 1) errors.push(`shell: must contain exactly one node of type "outlet" (found ${shell.outlets}).`);
        if (layout.shell.type === LAYOUT_NODE_TYPES.OUTLET) errors.push('shell: the shell itself can\'t be the outlet - put it inside a row or column.');
        layout.shell = shell.tree;
        let total = shell.count;

        const shellIds = new Set(seenIds);
        const pageKeys = new Set();
        const pagePaths = new Set();
        layout.pages = layout.pages.map((page) => {
            const where = `page "${page.key}"`;
            if (pageKeys.has(page.key)) errors.push(`${where}: the page key is used twice.`);
            if (pagePaths.has(page.path)) errors.push(`${where}: path "${page.path}" is used by another page.`);
            pageKeys.add(page.key);
            pagePaths.add(page.path);

            const tree = normalizeTree(page.tree, where, context);
            total += tree.count;
            if (tree.outlets > 0) errors.push(`${where}: only the shell may contain an outlet.`);

            for (const id of page.hideShell) {
                if (!shellIds.has(id)) errors.push(`${where}: hideShell "${id}" is not a node of the shell.`);
                if (id === layout.shell?.id) errors.push(`${where}: hideShell can't hide the whole shell.`);
            }
            return { ...page, tree: tree.tree };
        });
        if (!pagePaths.has('/')) errors.push('pages: one page must have the path "/" (the home page).');
        if (total > LAYOUT_LIMITS.MAX_NODES) errors.push(`The layout has ${total} nodes; the maximum is ${LAYOUT_LIMITS.MAX_NODES}.`);
        if (context.designNodes > DESIGN_LIMITS.MAX_TOTAL_NODES) {
            errors.push(`The components' designs have ${context.designNodes} nodes in all; the maximum is ${DESIGN_LIMITS.MAX_TOTAL_NODES}. Use simpler designs.`);
        }
        errors.unshift(...treeErrors);

        for (const name of designs.named.keys()) {
            if (!context.usedDesigns.has(name)) warnings.push(`designs.${name} is not used by any node.`);
        }

        // Links can only be checked once the trees are valid.
        if (treeErrors.length === 0) {
            const linkTargets = layoutTree.buildLinkTargets(layout);
            for (const menu of NAVIGATION_MENUS) checkLinks(layout.navigation[menu], `navigation.${menu}`, linkTargets, errors);

            const usedComponents = new Set(layoutTree.listNodes(layout).map(({ node }) => node.component).filter(Boolean));
            for (const component of usedComponents) {
                const menu = COMPONENTS_BY_KEY[component].menu;
                if (menu && layout.navigation[menu].length === 0) warnings.push(`${component} is used but navigation.${menu} has no links.`);
            }
        }

        return { errors, warnings, layout: errors.length ? null : layout };
    } catch (error) {
        throw error;
    }
};

module.exports = {
    validateLayout
};
