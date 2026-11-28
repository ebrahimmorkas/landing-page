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

// Checks a complete layout (after the template merge in
// scripts/lib/layoutFile.js) before `npm run apply-layout` saves it.
// LayoutMaster has no routes, so this is the only gate in front of it:
// a layout that passes here can always be drawn by the website.
//
// validateLayout(layout) -> { errors: [string], warnings: [string], layout }
// `layout` is the Joi-normalised copy to save.

const JOI_OPTIONS = { abortEarly: false, errors: { wrap: { label: false } } };
const CONTAINER_TYPES = [LAYOUT_NODE_TYPES.ROW, LAYOUT_NODE_TYPES.COLUMN];

// One node, without looking inside its children (they are checked one by one).
const nodeSchema = Joi.object({
    id: Joi.string().pattern(NODE_ID_PATTERN).required().label('id')
        .messages({ 'string.pattern.base': 'id must start with a letter and use only letters, digits, - and _ (max 50)' }),
    type: Joi.string().valid(...LAYOUT_NODE_TYPE_VALUES).required().label('type'),
    component: Joi.when('type', {
        is: LAYOUT_NODE_TYPES.COMPONENT,
        then: Joi.string().valid(...LAYOUT_COMPONENT_KEYS).required(),
        otherwise: Joi.forbidden()
    }).label('component'),
    children: Joi.when('type', {
        is: Joi.valid(...CONTAINER_TYPES),
        then: Joi.array().items(Joi.object().unknown(true)).min(1).max(LAYOUT_LIMITS.MAX_CHILDREN).required(),
        otherwise: Joi.forbidden()
    }).label('children'),
    gap: Joi.when('type', {
        is: Joi.valid(...CONTAINER_TYPES),
        then: Joi.string().valid(...LAYOUT_GAPS),
        otherwise: Joi.forbidden()
    }).label('gap'),
    padding: Joi.when('type', {
        is: Joi.valid(...CONTAINER_TYPES),
        then: Joi.string().valid(...LAYOUT_PADDINGS),
        otherwise: Joi.forbidden()
    }).label('padding'),
    // true = the children stay within a centred maximum width on wide screens.
    contained: Joi.when('type', {
        is: Joi.valid(...CONTAINER_TYPES),
        then: Joi.boolean().strict(),
        otherwise: Joi.forbidden()
    }).label('contained'),
    // Width inside a row: a share (1-12) or a fixed percentage ('25%').
    size: Joi.alternatives().try(
        Joi.number().integer().min(1).max(LAYOUT_LIMITS.MAX_SIZE_SHARE),
        Joi.string().pattern(SIZE_PERCENT_PATTERN)
    ).label('size').messages({ 'alternatives.match': `size must be a whole number 1-${LAYOUT_LIMITS.MAX_SIZE_SHARE} or a percentage such as "25%"` }),
    // Colour overrides for this node and its children: token -> hex or another token.
    colors: Joi.object().pattern(
        Joi.string().pattern(COLOR_NAME_PATTERN),
        Joi.alternatives().try(Joi.string().pattern(HEX_COLOR_PATTERN), Joi.string().pattern(COLOR_NAME_PATTERN))
    ).label('colors'),
    // Owner-set component options (which ones a component accepts is checked below).
    props: Joi.when('type', {
        is: LAYOUT_NODE_TYPES.COMPONENT,
        then: Joi.object({
            sticky: Joi.boolean().strict(),
            height: Joi.string().valid(...HERO_HEIGHTS)
        }),
        otherwise: Joi.forbidden()
    }).label('props')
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
        }).required()
    }).required(),
    shell: Joi.object().unknown(true).required().label('shell'),
    pages: Joi.array().items(pageSchema).min(1).max(LAYOUT_LIMITS.MAX_PAGES).required().label('pages'),
    navigation: Joi.object(Object.fromEntries(NAVIGATION_MENUS.map((menu) => [
        menu,
        Joi.array().items(link('Link')).max(LAYOUT_LIMITS.MAX_LINKS_PER_MENU).default([]).label(`navigation.${menu}`)
    ]))).default().label('navigation')
});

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

// Checks every node of one tree. `where` names the tree in messages
// ('shell', 'page "about"'). Adds the node ids to `seenIds`.
const checkTree = (root, where, { seenIds, colorNames, errors }) => {
    try {
        let count = 0;
        let outlets = 0;
        const stack = [{ node: root, depth: 1, path: where }];
        while (stack.length > 0) {
            const { node, depth, path } = stack.pop();
            count += 1;
            if (count > LAYOUT_LIMITS.MAX_NODES) {
                errors.push(`${where}: more than ${LAYOUT_LIMITS.MAX_NODES} nodes.`);
                break;
            }
            const label = `${path} > ${node?.id || '(no id)'}`;
            const { error } = nodeSchema.validate(node, JOI_OPTIONS);
            if (error) {
                describe(error).forEach((message) => errors.push(`${label}: ${message}`));
                continue;
            }

            if (seenIds.has(node.id)) errors.push(`${label}: id "${node.id}" is used more than once (ids must be unique across the shell and every page).`);
            seenIds.add(node.id);

            if (node.type === LAYOUT_NODE_TYPES.OUTLET) outlets += 1;

            if (node.type === LAYOUT_NODE_TYPES.COMPONENT && node.props) {
                const allowed = COMPONENTS_BY_KEY[node.component].props;
                Object.keys(node.props)
                    .filter((prop) => !allowed.includes(prop))
                    .forEach((prop) => errors.push(`${label}: ${node.component} has no option "${prop}" (allowed: ${allowed.join(', ') || 'none'}).`));
            }

            for (const [token, value] of Object.entries(node.colors || {})) {
                if (!colorNames.has(token)) errors.push(`${label}: colors.${token} is not a colour of the theme.`);
                if (!HEX_COLOR_PATTERN.test(value) && !colorNames.has(value)) {
                    errors.push(`${label}: colors.${token} = "${value}" is neither a hex colour nor a colour of the theme.`);
                }
            }

            if (layoutTree.isContainer(node)) {
                if (depth >= LAYOUT_LIMITS.MAX_DEPTH) {
                    errors.push(`${label}: nested deeper than ${LAYOUT_LIMITS.MAX_DEPTH} levels.`);
                    continue;
                }
                for (let i = node.children.length - 1; i >= 0; i -= 1) {
                    stack.push({ node: node.children[i], depth: depth + 1, path: label });
                }
            }
        }
        return { count, outlets };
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

const validateLayout = (input) => {
    try {
        const errors = [];
        const warnings = [];

        const { error, value: layout } = layoutSchema.validate(input, { ...JOI_OPTIONS, stripUnknown: true });
        if (error) return { errors: describe(error), warnings, layout: null };

        const extraColors = Object.keys(layout.theme.colors).filter((name) => !THEME_COLOR_TOKENS.includes(name));
        if (extraColors.length > LAYOUT_LIMITS.MAX_EXTRA_COLORS) {
            errors.push(`theme.colors: at most ${LAYOUT_LIMITS.MAX_EXTRA_COLORS} extra colours (found ${extraColors.length}).`);
        }
        const colorNames = new Set(Object.keys(layout.theme.colors));

        // Trees
        const seenIds = new Set();
        const treeErrors = [];
        const context = { seenIds, colorNames, errors: treeErrors };
        const shell = checkTree(layout.shell, 'shell', context);
        if (shell.outlets !== 1) errors.push(`shell: must contain exactly one node of type "outlet" (found ${shell.outlets}).`);
        if (layout.shell.type === LAYOUT_NODE_TYPES.OUTLET) errors.push('shell: the shell itself can\'t be the outlet - put it inside a row or column.');
        let total = shell.count;

        const shellIds = new Set(seenIds);
        const pageKeys = new Set();
        const pagePaths = new Set();
        for (const page of layout.pages) {
            const where = `page "${page.key}"`;
            if (pageKeys.has(page.key)) errors.push(`${where}: the page key is used twice.`);
            if (pagePaths.has(page.path)) errors.push(`${where}: path "${page.path}" is used by another page.`);
            pageKeys.add(page.key);
            pagePaths.add(page.path);

            const tree = checkTree(page.tree, where, context);
            total += tree.count;
            if (tree.outlets > 0) errors.push(`${where}: only the shell may contain an outlet.`);

            for (const id of page.hideShell) {
                if (!shellIds.has(id)) errors.push(`${where}: hideShell "${id}" is not a node of the shell.`);
                if (id === layout.shell.id) errors.push(`${where}: hideShell can't hide the whole shell.`);
            }
        }
        if (!pagePaths.has('/')) errors.push('pages: one page must have the path "/" (the home page).');
        if (total > LAYOUT_LIMITS.MAX_NODES) errors.push(`The layout has ${total} nodes; the maximum is ${LAYOUT_LIMITS.MAX_NODES}.`);
        errors.unshift(...treeErrors);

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
