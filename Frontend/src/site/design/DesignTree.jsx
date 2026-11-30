import { buildNodeColorStyle } from '../theme';
import { NODE_TYPES } from '../siteConstants';
import { childClasses, containerClasses, cx, isContainerType, sizeStyle } from '../layoutStyles';

const TEXT_ALIGNS = Object.freeze({ left: 'text-left', center: 'text-center', right: 'text-right' });

/**
 * Draws the layout inside a component (node.design, set by the platform
 * owner): rows / columns / grids of the component's parts.
 *
 * @param {Object} props
 * @param {Object} props.node - A design node
 * @param {Object} props.parts - part name -> (partNode) => element | null.
 *   The part node carries the owner's options (align, textSize, ratio...).
 *   A part that returns null is left out (no content, or not available).
 * @param {Object|null} props.parent - The parent design container
 * @param {string} props.className - Extra classes for this node
 */
const DesignTree = ({ node, parts, parent = null, className = '' }) => {
  if (!node) return null;
  const style = { ...buildNodeColorStyle(node.colors), ...(parent?.type === NODE_TYPES.ROW ? sizeStyle(node.size) : null) };
  const own = childClasses(node, parent, false);

  if (node.type === NODE_TYPES.PART) {
    const content = parts[node.part]?.(node);
    if (content === null || content === undefined || content === false) return null;
    return (
      // empty:hidden - a part whose content draws nothing takes no space (or grid cell).
      <div className={cx(own, TEXT_ALIGNS[node.align], 'empty:hidden', className)} style={style}>
        {content}
      </div>
    );
  }

  if (!isContainerType(node.type)) return null;
  return (
    // empty:hidden - a container whose parts are all empty takes no space.
    <div className={cx(containerClasses(node), own, 'empty:hidden', className)} style={style}>
      {(node.children || []).map((child, index) => (
        // A design never changes while the page is open, so the position is a stable key.
        // eslint-disable-next-line react/no-array-index-key
        <DesignTree key={index} node={child} parts={parts} parent={node} />
      ))}
    </div>
  );
};

export default DesignTree;
