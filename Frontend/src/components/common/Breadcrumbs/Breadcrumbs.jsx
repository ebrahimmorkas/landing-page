import React from 'react';
import { splitStyleProps, cx } from '../shared/styleProps';

const DefaultSeparator = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
  </svg>
);

const collapseItems = (items, maxItems) => {
  if (!maxItems || items.length <= maxItems) return items;
  const tailCount = Math.max(maxItems - 1, 1);
  return [items[0], { collapsed: true }, ...items.slice(items.length - tailCount)];
};

/**
 * A highly reusable Breadcrumbs Component
 *
 * @param {Object} props - Component properties
 * @param {Array} props.items - Trail definitions [{ label, href?, onClick?, icon? }]. The last
 *   item is treated as the current page (rendered as plain text with aria-current="page").
 * @param {React.ReactNode} props.separator - Custom separator between items (defaults to a chevron)
 * @param {number} props.maxItems - Collapse the middle of a long trail into an ellipsis once exceeded
 * @param {string} props.className - Additional CSS classes for the outer <nav>
 * @param {string} props.linkColor - Color of the clickable crumbs
 * @param {string} props.linkHoverColor - Hover color of the clickable crumbs
 * @param {string} props.currentColor - Color of the last (current page) crumb
 * @param {string} props.separatorColor - Color of the separators
 * @param {string} props.ariaLabel - Accessible label of the <nav>
 *
 * Style props (see shared/styleProps.js): bgColor, padding, fontSize, borderRadius, gap,
 * margin, ... style the <nav>.
 * Parts for `styles` / `classNames`: list, item, link, current, separator, ellipsis.
 */
const Breadcrumbs = ({
  items = [],
  separator,
  maxItems,
  className = '',
  linkColor,
  linkHoverColor,
  currentColor,
  separatorColor,
  ariaLabel = 'Breadcrumb',
  ...props
}) => {
  const { style, stateClassName, part, rest: restProps } = splitStyleProps(props);
  const visibleItems = collapseItems(items, maxItems);
  const linkPart = part(
    'link',
    cx('flex items-center gap-1.5 transition-colors', !linkColor && 'text-gray-500', !linkHoverColor && 'hover:text-blue-600', linkHoverColor && 'ui-hover-text'),
    { ...(linkColor ? { color: linkColor } : {}), ...(linkHoverColor ? { '--ui-hover-text': linkHoverColor } : {}) },
  );

  return (
    <nav aria-label={ariaLabel} className={cx(stateClassName, className)} style={style} {...restProps}>
      <ol {...part('list', cx('flex flex-wrap items-center gap-2', !style.fontSize && 'text-sm'))}>
        {visibleItems.map((item, index) => {
          const isLast = index === visibleItems.length - 1;

          return (
            <li key={item.collapsed ? `ellipsis-${index}` : item.label} {...part('item', 'flex items-center gap-2')}>
              {index > 0 && (
                <span aria-hidden="true" {...part('separator', cx('inline-flex', !separatorColor && 'text-gray-400'), separatorColor ? { color: separatorColor } : undefined)}>
                  {separator || <DefaultSeparator />}
                </span>
              )}

              {item.collapsed ? (
                <span {...part('ellipsis', 'text-gray-400 select-none')}>&hellip;</span>
              ) : isLast ? (
                <span
                  aria-current="page"
                  {...part('current', cx('flex items-center gap-1.5 font-medium', !currentColor && 'text-gray-900'), currentColor ? { color: currentColor } : undefined)}
                >
                  {item.icon}
                  {item.label}
                </span>
              ) : item.href ? (
                <a href={item.href} onClick={item.onClick} {...linkPart}>
                  {item.icon}
                  {item.label}
                </a>
              ) : (
                <button type="button" onClick={item.onClick} {...linkPart} className={cx(linkPart.className, 'cursor-pointer')}>
                  {item.icon}
                  {item.label}
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};

export default Breadcrumbs;
