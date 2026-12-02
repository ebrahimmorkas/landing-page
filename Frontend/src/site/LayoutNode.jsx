import { Suspense, memo } from 'react';
import { useSite } from './SiteContext';
import { COMPONENT_REGISTRY } from './componentRegistry';
import { buildNodeColorStyle } from './theme';
import { ANIMATION_NONE, COMPONENT_KEYS, NODE_TYPES } from './siteConstants';
import { childClasses, containerClasses, cx, isContainerType, sizeStyle } from './layoutStyles';
import useEntrance from './animation/useEntrance';
import NotFound from './pages/NotFound';

// node.hover -> the class of its effect (src/index.css).
const HOVER_CLASSES = Object.freeze({
  lift: 'site-hover-lift',
  grow: 'site-hover-grow',
  glow: 'site-hover-glow',
  zoomImage: 'site-hover-zoomImage',
});

/**
 * Draws one node of the vendor's layout (and, for rows / columns / grids,
 * its children). Every node is wrapped in an element with id = node.id, so
 * links like '/about#team' scroll to it, and carries its colour overrides
 * and animations (node.animate, node.hover - resolved by apply-layout).
 *
 * @param {Object} props
 * @param {Object} props.node
 * @param {Object|null} props.parent - The parent container node (null = the root)
 * @param {number} props.staggerIndex - Position among its siblings when the parent staggers (-1 = no)
 * @param {Object|null} props.page - The current page (null = not found)
 * @param {Set} props.hidden - Shell node ids this page hides
 */
const LayoutNode = ({ node, parent = null, staggerIndex = -1, page, hidden }) => {
  const { pageContent, layout } = useSite();
  const { watch, attrs: entranceAttrs, style: entranceStyle } = useEntrance(node?.animate, staggerIndex);
  if (!node || hidden.has(node.id)) return null;

  const style = {
    ...buildNodeColorStyle(node.colors),
    ...(parent?.type === NODE_TYPES.ROW ? sizeStyle(node.size) : null),
    ...entranceStyle,
  };
  // empty:hidden - a component with nothing to show leaves no empty gap.
  const classes = cx('scroll-mt-24 empty:hidden', childClasses(node, parent, true));

  if (isContainerType(node.type)) {
    const staggers = !!node.animate?.stagger;
    return (
      <div
        id={node.id}
        ref={watch}
        {...entranceAttrs}
        className={cx(classes, containerClasses(node), node.contained && 'mx-auto w-full max-w-7xl')}
        style={style}
      >
        {(node.children || []).map((child, index) => (
          <LayoutNode key={child.id} node={child} parent={node} staggerIndex={staggers ? index : -1} page={page} hidden={hidden} />
        ))}
      </div>
    );
  }

  if (node.type === NODE_TYPES.OUTLET) {
    const transition = layout.theme?.animation?.pageTransition;
    return (
      <main id={node.id} className={classes} style={style}>
        {/* Keyed by page: a new page mounts a new element, which plays the page change. */}
        <div key={page?.key || 'not-found'} className="w-full" data-page-anim={transition !== ANIMATION_NONE ? transition : undefined}>
          {page ? <LayoutNode node={page.tree} page={page} hidden={hidden} /> : <NotFound />}
        </div>
      </main>
    );
  }

  const Component = node.type === NODE_TYPES.COMPONENT ? COMPONENT_REGISTRY[node.component] : null;
  // A component this version of the website doesn't know yet is skipped.
  if (!Component) return null;
  // A sticky navbar sticks by its wrapper: the wrapper's parent spans the whole page.
  const sticky = node.component === COMPONENT_KEYS.NAVBAR && node.props?.sticky ? 'sticky top-0 z-40' : '';
  return (
    <div
      id={node.id}
      ref={watch}
      {...entranceAttrs}
      className={cx(classes, sticky, HOVER_CLASSES[node.hover])}
      style={style}
    >
      <Suspense fallback={null}>
        <Component node={node} content={pageContent?.[node.id]} />
      </Suspense>
    </div>
  );
};

export default memo(LayoutNode);
