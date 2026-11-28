import React, { useState } from 'react';
import { splitStyleProps, cx } from '../shared/styleProps';

const ChevronIcon = ({ open, className = '', style }) => (
  <svg
    className={cx('w-5 h-5 flex-shrink-0 text-gray-400 transition-transform duration-200', open && 'rotate-180', className)}
    style={style}
    fill="none"
    stroke="currentColor"
    viewBox="0 0 24 24"
  >
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
  </svg>
);

/**
 * A highly reusable Accordion Component
 *
 * @param {Object} props - Component properties
 * @param {Array} props.items - Section definitions [{ key, title, content, disabled?, className?, style? }]
 * @param {Array} props.openKeys - Controlled array of currently open item keys
 * @param {Array} props.defaultOpenKeys - Default open keys (uncontrolled)
 * @param {Function} props.onChange - (openKeys) => void
 * @param {boolean} props.allowMultiple - Allow more than one section open at once
 * @param {string} props.variant - Visual style (bordered, separated)
 * @param {string} props.className - Additional CSS classes for the outer wrapper
 * @param {React.ReactNode} props.icon - Custom expand icon (rotated 180deg when open); null hides it
 *
 * Style props (see shared/styleProps.js): width, bgColor, textColor, borderColor,
 * borderRadius, padding, fontSize, gap, ... style the outer wrapper.
 * Parts for `styles` / `classNames`: item, itemOpen, header, headerOpen, icon, panel.
 */
const Accordion = ({
  items = [],
  openKeys,
  defaultOpenKeys = [],
  onChange,
  allowMultiple = false,
  variant = 'bordered',
  className = '',
  icon,
  ...props
}) => {
  const { style, stateClassName, part, rest: restProps } = splitStyleProps(props);
  const [internalOpenKeys, setInternalOpenKeys] = useState(defaultOpenKeys);

  const isControlled = openKeys !== undefined;
  const currentOpenKeys = isControlled ? openKeys : internalOpenKeys;

  const toggle = (item) => {
    if (item.disabled) return;

    const isOpen = currentOpenKeys.includes(item.key);
    let next;

    if (allowMultiple) {
      next = isOpen ? currentOpenKeys.filter((k) => k !== item.key) : [...currentOpenKeys, item.key];
    } else {
      next = isOpen ? [] : [item.key];
    }

    if (!isControlled) setInternalOpenKeys(next);
    if (onChange) onChange(next);
  };

  const wrapperClasses =
    variant === 'bordered'
      ? 'border border-gray-200 rounded-lg divide-y divide-gray-200'
      : 'space-y-3';

  return (
    <div className={cx(wrapperClasses, stateClassName, className)} style={style} {...restProps}>
      {items.map((item) => {
        const isOpen = currentOpenKeys.includes(item.key);

        return (
          <div
            key={item.key}
            className={cx(
              variant === 'separated' && 'border border-gray-200 rounded-lg',
              part('item').className,
              isOpen && part('itemOpen').className,
              item.className,
            )}
            style={{ ...part('item').style, ...(isOpen ? part('itemOpen').style : {}), ...item.style }}
          >
            <h3>
              <button
                type="button"
                onClick={() => toggle(item)}
                disabled={item.disabled}
                aria-expanded={isOpen}
                aria-controls={`accordion-panel-${item.key}`}
                id={`accordion-header-${item.key}`}
                className={cx(
                  'flex w-full items-center justify-between gap-4 px-4 py-3 text-left font-medium',
                  'transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg',
                  item.disabled ? 'opacity-50 cursor-not-allowed text-gray-400' : cx(!style.color && 'text-gray-900', 'hover:bg-gray-50'),
                  part('header').className,
                  isOpen && part('headerOpen').className,
                )}
                style={{ ...part('header').style, ...(isOpen ? part('headerOpen').style : {}) }}
              >
                {item.title}
                {icon === undefined ? (
                  <ChevronIcon open={isOpen} {...part('icon')} />
                ) : (
                  icon && (
                    <span {...part('icon', cx('flex-shrink-0 transition-transform duration-200', isOpen && 'rotate-180'))}>{icon}</span>
                  )
                )}
              </button>
            </h3>

            <div
              className={`grid transition-[grid-template-rows] duration-200 ease-in-out ${isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
            >
              <div className="overflow-hidden">
                <div
                  id={`accordion-panel-${item.key}`}
                  role="region"
                  aria-labelledby={`accordion-header-${item.key}`}
                  {...part('panel', cx('px-4 pb-4', !style.fontSize && 'text-sm', !style.color && 'text-gray-600'))}
                >
                  {item.content}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default Accordion;
