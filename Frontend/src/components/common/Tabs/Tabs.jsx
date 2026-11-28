import React, { useRef, useState } from 'react';
import { splitStyleProps, cx } from '../shared/styleProps';

/**
 * A highly reusable Tabs Component
 *
 * @param {Object} props - Component properties
 * @param {Array} props.items - Tab definitions [{ key, label, icon?, disabled?, content?, className?, style? }]
 * @param {string} props.value - Controlled active tab key
 * @param {string} props.defaultValue - Default active tab key (uncontrolled)
 * @param {Function} props.onChange - (key) => void, called when the active tab changes
 * @param {string} props.variant - Visual style (underline, pills, bordered)
 * @param {string} props.size - Tab size (sm, md, lg)
 * @param {boolean} props.fullWidth - Stretch tabs to fill the available width
 * @param {string} props.className - Additional CSS classes for the tab list
 * @param {string} props.panelClassName - Additional CSS classes for the content panel
 * @param {string} props.activeColor - Any CSS color for the active tab (pill background,
 *   underline/indicator and text, depending on the variant)
 * @param {string} props.activeTextColor - Text color of the active tab (e.g. white on a dark pill)
 * @param {string} props.inactiveTextColor - Text color of the inactive tabs
 *
 * Style props (see shared/styleProps.js): width/minWidth/maxWidth/margin size the whole
 * component; bgColor, borderColor, padding, gap, fontSize, ... style the tab list.
 * Parts for `styles` / `classNames`: wrapper, list, tab, tabActive, tabDisabled, icon,
 * indicator, panel.
 */
const Tabs = ({
  items = [],
  value,
  defaultValue,
  onChange,
  variant = 'underline',
  size = 'md',
  fullWidth = false,
  className = '',
  panelClassName = '',
  activeColor,
  activeTextColor,
  inactiveTextColor,
  ...props
}) => {
  const { outerStyle, innerStyle, stateClassName, part, rest: restProps } = splitStyleProps(props);
  const [internalValue, setInternalValue] = useState(defaultValue ?? items[0]?.key);
  const tabRefs = useRef({});

  const isControlled = value !== undefined;
  const activeKey = isControlled ? value : internalValue;

  const selectTab = (item) => {
    if (item.disabled) return;
    if (!isControlled) setInternalValue(item.key);
    if (onChange) onChange(item.key);
  };

  const focusTab = (index) => {
    const enabled = items.filter((i) => !i.disabled);
    if (enabled.length === 0) return;
    const target = enabled[(index + enabled.length) % enabled.length];
    tabRefs.current[target.key]?.focus();
    selectTab(target);
  };

  const handleKeyDown = (e, currentIndex) => {
    const enabled = items.filter((i) => !i.disabled);
    const currentEnabledIndex = enabled.findIndex((i) => i.key === items[currentIndex].key);

    switch (e.key) {
      case 'ArrowRight':
        e.preventDefault();
        focusTab(currentEnabledIndex + 1);
        break;
      case 'ArrowLeft':
        e.preventDefault();
        focusTab(currentEnabledIndex - 1);
        break;
      case 'Home':
        e.preventDefault();
        focusTab(0);
        break;
      case 'End':
        e.preventDefault();
        focusTab(enabled.length - 1);
        break;
      default:
        break;
    }
  };

  const sizeClasses = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2 text-sm',
    lg: 'px-5 py-2.5 text-base',
  };

  const listVariantClasses = {
    underline: 'border-b border-gray-200 gap-6',
    pills: 'flex-wrap gap-2',
    line: 'flex-wrap gap-x-1 gap-y-1 border-b border-gray-200',
    bordered: 'border border-gray-200 rounded-lg p-1 gap-1 bg-gray-50',
  };

  const getTabClasses = (item) => {
    const isActive = item.key === activeKey;
    const base = `inline-flex items-center gap-2 font-medium transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-md ${sizeClasses[size]}`;
    const disabledClasses = item.disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer';

    if (variant === 'pills') {
      return `${base} ${disabledClasses} ${isActive ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`;
    }

    if (variant === 'line') {
      // Underline is drawn by the gradient <span> in the render below.
      return `relative inline-flex items-center gap-2 px-3.5 py-2.5 text-sm rounded-t-md transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${disabledClasses} ${
        isActive ? 'font-semibold text-violet-700 bg-violet-50/60' : 'font-medium text-gray-500 hover:text-gray-900 hover:bg-gray-50'
      }`;
    }

    if (variant === 'bordered') {
      return `${base} ${disabledClasses} ${isActive ? 'bg-white shadow text-blue-700' : 'text-gray-600 hover:text-gray-900'}`;
    }

    // underline (default)
    return `${base} ${disabledClasses} border-b-2 -mb-px rounded-none ${
      isActive ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
    }`;
  };

  // Inline colors for a tab, layered: variant accent -> custom text colors -> parts -> the item's own style.
  const getTabStyle = (item) => {
    const isActive = item.key === activeKey;
    const accent = {};
    if (isActive && activeColor) {
      if (variant === 'pills') Object.assign(accent, { backgroundColor: activeColor, color: '#fff' });
      else if (variant === 'underline') Object.assign(accent, { borderColor: activeColor, color: activeColor });
      else Object.assign(accent, { color: activeColor });
    }
    if (isActive && activeTextColor) accent.color = activeTextColor;
    if (!isActive && inactiveTextColor) accent.color = inactiveTextColor;
    return {
      ...accent,
      ...part('tab').style,
      ...(isActive ? part('tabActive').style : {}),
      ...(item.disabled ? part('tabDisabled').style : {}),
      ...item.style,
    };
  };

  const activeItem = items.find((i) => i.key === activeKey);

  return (
    <div {...part('wrapper', '', outerStyle)}>
      <div
        role="tablist"
        {...part('list', cx('flex', fullWidth && 'w-full', listVariantClasses[variant], stateClassName, className), innerStyle)}
        {...restProps}
      >
        {items.map((item, index) => (
          <button
            key={item.key}
            ref={(el) => (tabRefs.current[item.key] = el)}
            type="button"
            role="tab"
            id={`tab-${item.key}`}
            aria-selected={item.key === activeKey}
            aria-controls={`tabpanel-${item.key}`}
            disabled={item.disabled}
            tabIndex={item.key === activeKey ? 0 : -1}
            onClick={() => selectTab(item)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={cx(
              getTabClasses(item),
              fullWidth && 'flex-1 justify-center',
              part('tab').className,
              item.key === activeKey && part('tabActive').className,
              item.disabled && part('tabDisabled').className,
              item.className,
            )}
            style={getTabStyle(item)}
          >
            {item.icon && <span {...part('icon', 'flex-shrink-0')}>{item.icon}</span>}
            {item.label}
            {variant === 'line' && (
              <span
                aria-hidden="true"
                {...part(
                  'indicator',
                  cx(
                    'pointer-events-none absolute inset-x-2 -bottom-px h-[3px] rounded-full transition-all duration-200 origin-center',
                    !activeColor && 'bg-gradient-to-r from-violet-500 via-fuchsia-500 to-pink-500',
                    item.key === activeKey ? 'opacity-100 scale-x-100' : 'opacity-0 scale-x-0',
                  ),
                  activeColor ? { backgroundColor: activeColor } : undefined,
                )}
              />
            )}
          </button>
        ))}
      </div>

      {activeItem?.content && (
        <div
          role="tabpanel"
          id={`tabpanel-${activeItem.key}`}
          aria-labelledby={`tab-${activeItem.key}`}
          {...part('panel', cx('pt-4', panelClassName))}
        >
          {activeItem.content}
        </div>
      )}
    </div>
  );
};

export default Tabs;
