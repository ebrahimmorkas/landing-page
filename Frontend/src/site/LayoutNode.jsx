import { Suspense, memo } from 'react';
import { useSite } from './SiteContext';
import { COMPONENT_REGISTRY } from './componentRegistry';
import { buildNodeColorStyle } from './theme';
import { NODE_TYPES } from './siteConstants';
import { childClasses, containerClasses, cx, isContainerType, sizeStyle } from './layoutStyles';
import NotFound from './pages/NotFound';

/**
 * Draws one node of the vendor's layout (and, for rows / columns / grids,
 * its children). Every node is wrapped in an element with id = node.id, so
 * links like '/about#team' scroll to it, and carries its colour overrides.
 *
 * @param {Object} props
 * @param {Object} props.node
 * @param {Object|null} props.parent - The parent container node (null = the root)
 * @param {Object|null} props.page - The current page (null = not found)
 * @param {Set} props.hidden - Shell node ids this page hides
 */
const LayoutNode = ({ node, parent = null, page, hidden }) => {
  const { pageContent } = useSite();
  if (!node || hidden.has(node.id)) return null;

  const style = { ...buildNodeColorStyle(node.colors), ...(parent?.type === NODE_TYPES.ROW ? sizeStyle(node.size) : null) };
  // empty:hidden - a component with nothing to show leaves no empty gap.
  const classes = cx('scroll-mt-24 empty:hidden', childClasses(node, parent, true));

  if (isContainerType(node.type)) {
    return (
      <div
        id={node.id}
        className={cx(classes, containerClasses(node), node.contained && 'mx-auto w-full max-w-7xl')}
        style={style}
      >
        {(node.children || []).map((child) => (
          <LayoutNode key={child.id} node={child} parent={node} page={page} hidden={hidden} />
        ))}
      </div>
    );
  }

  if (node.type === NODE_TYPES.OUTLET) {
    return (
      <main id={node.id} className={classes} style={style}>
        {page ? <LayoutNode key={page.key} node={page.tree} page={page} hidden={hidden} /> : <NotFound />}
      </main>
    );
  }

  const Component = node.type === NODE_TYPES.COMPONENT ? COMPONENT_REGISTRY[node.component] : null;
  // A component this version of the website doesn't know yet is skipped.
  if (!Component) return null;
  return (
    <div id={node.id} className={classes} style={style}>
      <Suspense fallback={null}>
        <Component node={node} content={pageContent?.[node.id]} />
      </Suspense>
    </div>
  );
};

export default memo(LayoutNode);
