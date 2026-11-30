const { LAYOUT_NODE_TYPES, COMPONENTS_BY_KEY, LAYOUT_LIMITS } = require('../constants/layoutConstants');
const componentDesign = require('./componentDesign');

// Helpers for walking a LayoutMaster (shell + pages[].tree). Used by the
// services (content nodes, link targets) and by utils/layoutValidator.js.
// Every walk is iterative and stops at LAYOUT_LIMITS, so a broken document
// can never recurse without end.

const CONTAINER_TYPES = new Set([LAYOUT_NODE_TYPES.ROW, LAYOUT_NODE_TYPES.COLUMN, LAYOUT_NODE_TYPES.GRID]);

const isContainer = (node) => {
    try {
        return !!node && CONTAINER_TYPES.has(node.type);
    } catch (error) {
        throw error;
    }
};

// Calls visit(node, depth) for every node of a tree, parents first. Stops
// after LAYOUT_LIMITS.MAX_NODES nodes or below MAX_DEPTH (the validator
// reports those; readers just ignore the rest).
const walkTree = (root, visit) => {
    try {
        if (!root || typeof root !== 'object') return;
        const stack = [{ node: root, depth: 1 }];
        let visited = 0;
        while (stack.length > 0 && visited < LAYOUT_LIMITS.MAX_NODES) {
            const { node, depth } = stack.pop();
            if (!node || typeof node !== 'object') continue;
            visited += 1;
            visit(node, depth);
            if (isContainer(node) && Array.isArray(node.children) && depth < LAYOUT_LIMITS.MAX_DEPTH) {
                // Reversed so children are visited in their written order.
                for (let i = node.children.length - 1; i >= 0; i -= 1) {
                    stack.push({ node: node.children[i], depth: depth + 1 });
                }
            }
        }
    } catch (error) {
        throw error;
    }
};

// Every node of the layout with where it lives: { node, pageKey } where
// pageKey is null for the shell. In shell-then-pages order.
const listNodes = (layout) => {
    try {
        const nodes = [];
        walkTree(layout?.shell, (node) => nodes.push({ node, pageKey: null }));
        for (const page of layout?.pages || []) {
            walkTree(page.tree, (node) => nodes.push({ node, pageKey: page.key }));
        }
        return nodes;
    } catch (error) {
        throw error;
    }
};

// The nodes the vendor fills in (components with hasContent whose design
// shows at least one of their fields), with a label for the admin panel:
// [{ nodeId, component, pageKey, pageTitle, fields, requiredFields }].
const listContentNodes = (layout) => {
    try {
        const pageTitles = new Map((layout?.pages || []).map((page) => [page.key, page.title]));
        return listNodes(layout)
            .filter(({ node }) => node.type === LAYOUT_NODE_TYPES.COMPONENT && COMPONENTS_BY_KEY[node.component]?.hasContent)
            .map(({ node, pageKey }) => {
                const fields = componentDesign.contentFieldsOf(node);
                return {
                    nodeId: node.id,
                    component: node.component,
                    pageKey,
                    pageTitle: pageKey === null ? 'Every page' : pageTitles.get(pageKey) || pageKey,
                    fields,
                    requiredFields: componentDesign.requiredFieldsOf(node, fields)
                };
            })
            // A design that shows none of the vendor's fields leaves nothing to fill in.
            .filter((node) => node.fields.length > 0);
    } catch (error) {
        throw error;
    }
};

// One content node by id, or null.
const findContentNode = (layout, nodeId) => {
    try {
        return listContentNodes(layout).find((node) => node.nodeId === nodeId) || null;
    } catch (error) {
        throw error;
    }
};

// Which section ids each page has: Map(path -> Set(nodeId)). The shell's
// nodes are on every page except the ones the page hides.
const buildLinkTargets = (layout) => {
    try {
        const shellIds = [];
        walkTree(layout?.shell, (node) => {
            if (node.id) shellIds.push(node.id);
        });
        const targets = new Map();
        for (const page of layout?.pages || []) {
            const hidden = new Set(page.hideShell || []);
            const ids = new Set(shellIds.filter((id) => !hidden.has(id)));
            walkTree(page.tree, (node) => {
                if (node.id) ids.add(node.id);
            });
            targets.set(page.path, ids);
        }
        return targets;
    } catch (error) {
        throw error;
    }
};

// Does an internal link ('/about', '/about#team', '#team') point at a page
// (and section) of the layout? A bare '#team' must exist on `currentPath`,
// or - when currentPath is null (a shell / menu link, shown on every page) -
// on at least one page.
const isInternalLinkValid = (href, linkTargets, currentPath = null) => {
    try {
        const hashIndex = href.indexOf('#');
        const path = hashIndex === -1 ? href : href.slice(0, hashIndex);
        const section = hashIndex === -1 ? null : href.slice(hashIndex + 1);

        if (path) {
            const ids = linkTargets.get(path);
            return !!ids && (!section || ids.has(section));
        }
        if (!section) return false;
        if (currentPath !== null) return !!linkTargets.get(currentPath)?.has(section);
        return [...linkTargets.values()].some((ids) => ids.has(section));
    } catch (error) {
        throw error;
    }
};

module.exports = {
    isContainer,
    walkTree,
    listNodes,
    listContentNodes,
    findContentNode,
    buildLinkTargets,
    isInternalLinkValid
};
