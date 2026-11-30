import { NODE_TYPES, SIZE_PERCENT_PATTERN } from './siteConstants';

// Tailwind classes for the options of layout / design containers and their
// children. Shared by LayoutNode (the page layout) and DesignTree (the layout
// inside a component). Full class names only, so Tailwind finds them.

export const GAPS = Object.freeze({ none: 'gap-0', sm: 'gap-3', md: 'gap-6', lg: 'gap-8', xl: 'gap-12' });
export const PADDINGS = Object.freeze({ none: '', sm: 'p-3 md:p-4', md: 'p-4 md:p-6', lg: 'p-6 md:p-10' });
const ALIGNS = Object.freeze({ start: 'items-start', center: 'items-center', end: 'items-end', stretch: 'items-stretch' });
const JUSTIFIES = Object.freeze({
  start: 'justify-start',
  center: 'justify-center',
  end: 'justify-end',
  between: 'justify-between',
});
const BORDERS = Object.freeze({
  none: '',
  top: 'border-t border-site-border',
  bottom: 'border-b border-site-border',
  all: 'rounded-2xl border border-site-border',
});
const HIDE_ON = Object.freeze({ mobile: 'max-md:hidden', desktop: 'md:hidden' });
// One column on phones, two on small tablets, `columns` from md up.
const GRID_COLUMNS = Object.freeze({
  1: 'md:grid-cols-1',
  2: 'sm:grid-cols-2',
  3: 'sm:grid-cols-2 md:grid-cols-3',
  4: 'sm:grid-cols-2 md:grid-cols-4',
  5: 'sm:grid-cols-2 md:grid-cols-5',
  6: 'sm:grid-cols-2 md:grid-cols-6',
});

export const isContainerType = (type) => type === NODE_TYPES.ROW || type === NODE_TYPES.COLUMN || type === NODE_TYPES.GRID;

export const cx = (...classes) => classes.filter(Boolean).join(' ');

/** The classes of a row / column / grid itself. */
export const containerClasses = (node) => {
  let layout;
  if (node.type === NODE_TYPES.GRID) layout = cx('grid grid-cols-1', GRID_COLUMNS[node.columns] || GRID_COLUMNS[2]);
  else if (node.type === NODE_TYPES.ROW) layout = node.stack === false ? 'flex flex-row' : 'flex flex-col md:flex-row';
  else layout = 'flex flex-col';
  return cx(
    layout,
    GAPS[node.gap] || GAPS.md,
    PADDINGS[node.padding],
    ALIGNS[node.align],
    node.type === NODE_TYPES.GRID ? '' : JUSTIFIES[node.justify],
    BORDERS[node.border],
  );
};

// node.size inside a row: a share (2 = twice as wide as a 1) or a fixed
// percentage. A row that stacks on phones only applies it from md up.
export const sizeStyle = (size) => {
  if (Number.isInteger(size) && size > 0) return { '--node-flex': `${size} 1 0%` };
  if (typeof size === 'string' && SIZE_PERCENT_PATTERN.test(size)) return { '--node-flex': `0 1 ${size}` };
  return null;
};

/**
 * The classes a node needs from its parent.
 * @param {Object} node
 * @param {Object|null} parent - The parent container node (null = the root)
 * @param {boolean} equalShares - true (page layout): a row's children without
 *   a size share the width equally; false (designs): they take their own width
 */
export const childClasses = (node, parent, equalShares) => {
  const hide = HIDE_ON[node.hideOn];
  if (parent?.type !== NODE_TYPES.ROW) {
    return cx(parent?.type === NODE_TYPES.GRID ? 'min-w-0' : equalShares ? 'w-full' : '', hide);
  }
  const stacks = parent.stack !== false;
  if (!equalShares && !sizeStyle(node.size)) return cx('min-w-0', hide);
  return cx(
    'min-w-0 [--node-flex:1_1_0%]',
    stacks ? 'md:flex-(--node-flex)' : 'flex-(--node-flex)',
    hide,
  );
};
