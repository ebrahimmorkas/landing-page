const { DESIGN_NODE_TYPES, DESIGN_LIMITS, CONTENT_FIELD_RULES } = require('../constants/componentDesignConstants');

// Reading a component node's design (node.design, resolved by apply-layout):
// which parts it shows, and so which content fields the vendor is asked for.

const CONTAINER_TYPES = new Set([DESIGN_NODE_TYPES.ROW, DESIGN_NODE_TYPES.COLUMN, DESIGN_NODE_TYPES.GRID]);

// The part names a design shows: Set('image', 'title', ...). null = the node
// has no design (a layout saved before designs existed: every part shows).
const collectParts = (design) => {
    try {
        if (!design || typeof design !== 'object') return null;
        const parts = new Set();
        const stack = [design];
        let visited = 0;
        while (stack.length > 0 && visited < DESIGN_LIMITS.MAX_NODES) {
            const node = stack.pop();
            visited += 1;
            if (!node || typeof node !== 'object') continue;
            if (node.type === DESIGN_NODE_TYPES.PART && typeof node.part === 'string') parts.add(node.part);
            if (CONTAINER_TYPES.has(node.type) && Array.isArray(node.children)) stack.push(...node.children);
        }
        return parts;
    } catch (error) {
        throw error;
    }
};

// The PageContent fields the vendor is asked for on this node, in form order
// ([] = nothing to fill in).
const contentFieldsOf = (node) => {
    try {
        const rules = CONTENT_FIELD_RULES[node?.component];
        if (!rules) return [];
        const parts = collectParts(node.design);
        return rules.fields.filter((field) => !parts || parts.has(field) || rules.always.includes(field));
    } catch (error) {
        throw error;
    }
};

// The fields that must be filled in on this node (their part is shown).
const requiredFieldsOf = (node, fields = contentFieldsOf(node)) => {
    try {
        const rules = CONTENT_FIELD_RULES[node?.component];
        if (!rules) return [];
        return rules.requiredIfShown.filter((field) => fields.includes(field));
    } catch (error) {
        throw error;
    }
};

module.exports = {
    collectParts,
    contentFieldsOf,
    requiredFieldsOf
};
