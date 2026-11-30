import { NODE_TYPES } from '../siteConstants';
import { isContainerType, PADDINGS } from '../layoutStyles';

// Helpers for the layout inside components (node.design).

const MAX_DESIGN_NODES = 40; // DESIGN_LIMITS.MAX_NODES

// part.textSize (TEXT_SIZES) -> classes; big sizes shrink on phones.
const TEXT_SIZES = Object.freeze({
  xs: 'text-xs',
  sm: 'text-sm',
  md: 'text-base',
  lg: 'text-lg',
  xl: 'text-xl',
  '2xl': 'text-xl md:text-2xl',
  '3xl': 'text-2xl md:text-3xl',
  '4xl': 'text-3xl md:text-5xl',
});

/** The classes of a text size, or of `fallback` when the design gives none. */
export const textSizeClass = (size, fallback) => TEXT_SIZES[size] || TEXT_SIZES[fallback] || '';

/** The part names a design shows: Set('image', 'title', ...). */
export const collectParts = (design) => {
  const parts = new Set();
  const stack = design ? [design] : [];
  let visited = 0;
  while (stack.length > 0 && visited < MAX_DESIGN_NODES) {
    const node = stack.pop();
    visited += 1;
    if (node?.type === NODE_TYPES.PART) parts.add(node.part);
    else if (isContainerType(node?.type) && Array.isArray(node.children)) stack.push(...node.children);
  }
  return parts;
};

/**
 * node.design, or - for a layout saved before designs existed - every part
 * one below another.
 */
export const designOf = (node, partNames) =>
  node.design || { type: NODE_TYPES.COLUMN, gap: 'md', children: partNames.map((part) => ({ type: NODE_TYPES.PART, part })) };

/** Does the design show at least one part that has something to show? */
export const showsAnything = (design, hasValue) => [...collectParts(design)].some((part) => hasValue[part]);

/**
 * The box of a component from its props (padding, border, shadow, rounded).
 * Full-width bars (Navbar, Footer) draw their own border instead.
 */
export const boxClasses = (props = {}, { withBorder = true, withPadding = true } = {}) =>
  [
    withPadding ? PADDINGS[props.padding] : '',
    withBorder && props.border ? 'border border-site-border' : '',
    props.shadow ? 'shadow-sm' : '',
    props.rounded ? 'rounded-2xl overflow-hidden' : '',
  ]
    .filter(Boolean)
    .join(' ');
