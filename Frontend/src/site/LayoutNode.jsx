import { Suspense, memo } from 'react';
import { useSite } from './SiteContext';
import { COMPONENT_REGISTRY } from './componentRegistry';
import { buildNodeColorStyle } from './theme';
import { NODE_TYPES, SIZE_PERCENT_PATTERN } from './siteConstants';
import NotFound from './pages/NotFound';

const GAPS = Object.freeze({ none: 'gap-0', sm: 'gap-3', md: 'gap-6', lg: 'gap-8', xl: 'gap-12' });
const PADDINGS = Object.freeze({ none: '', sm: 'p-3 md:p-4', md: 'p-4 md:p-6', lg: 'p-6 md:p-10' });

// node.size inside a row: a share (2 = twice as wide as a 1) or a fixed
// percentage. Rows stack on phones, so it only applies from md up.
const sizeStyle = (size) => {
  if (Number.isInteger(size) && size > 0) return { '--node-flex': `${size} 1 0%` };
  if (typeof size === 'string' && SIZE_PERCENT_PATTERN.test(size)) return { '--node-flex': `0 1 ${size}` };
  return null;
};

/**
 * Draws one node of the vendor's layout (and, for rows / columns, its
 * children). Every node is wrapped in an element with id = node.id, so
 * links like '/about#team' scroll to it, and carries its colour overrides.
 *
 * @param {Object} props
 * @param {Object} props.node
 * @param {string|null} props.parentType - 'row' | 'column' | null (the root)
 * @param {Object|null} props.page - The current page (null = not found)
 * @param {Set} props.hidden - Shell node ids this page hides
 */
const LayoutNode = ({ node, parentType = null, page, hidden }) => {
  const { pageContent } = useSite();
  if (!node || hidden.has(node.id)) return null;

  const isContainer = node.type === NODE_TYPES.ROW || node.type === NODE_TYPES.COLUMN;
  const style = { ...buildNodeColorStyle(node.colors), ...(parentType === NODE_TYPES.ROW ? sizeStyle(node.size) : null) };
  const classes = [
    'scroll-mt-24',
    // A component with nothing to show leaves no empty gap.
    'empty:hidden',
    parentType === NODE_TYPES.ROW ? 'min-w-0 [--node-flex:1_1_0%] md:flex-(--node-flex)' : 'w-full',
  ];

  if (isContainer) {
    classes.push(
      'flex',
      node.type === NODE_TYPES.ROW ? 'flex-col md:flex-row' : 'flex-col',
      GAPS[node.gap] || GAPS.md,
      PADDINGS[node.padding] || '',
      node.contained ? 'mx-auto w-full max-w-7xl' : '',
    );
    return (
      <div id={node.id} className={classes.join(' ')} style={style}>
        {(node.children || []).map((child) => (
          <LayoutNode key={child.id} node={child} parentType={node.type} page={page} hidden={hidden} />
        ))}
      </div>
    );
  }

  if (node.type === NODE_TYPES.OUTLET) {
    return (
      <main id={node.id} className={classes.join(' ')} style={style}>
        {page ? <LayoutNode key={page.key} node={page.tree} page={page} hidden={hidden} /> : <NotFound />}
      </main>
    );
  }

  const Component = node.type === NODE_TYPES.COMPONENT ? COMPONENT_REGISTRY[node.component] : null;
  // A component this version of the website doesn't know yet is skipped.
  if (!Component) return null;
  return (
    <div id={node.id} className={classes.join(' ')} style={style}>
      <Suspense fallback={null}>
        <Component node={node} content={pageContent?.[node.id]} />
      </Suspense>
    </div>
  );
};

export default memo(LayoutNode);
