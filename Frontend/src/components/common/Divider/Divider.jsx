import React from 'react';
import { splitStyleProps, cx, toCssValue } from '../shared/styleProps';

/**
 * A highly reusable Divider Component
 *
 * @param {Object} props - Component properties
 * @param {string} props.orientation - Divider orientation (horizontal, vertical)
 * @param {React.ReactNode} props.label - Optional label rendered in the middle (horizontal only)
 * @param {string} props.labelPosition - Where the label sits (left, center, right)
 * @param {string} props.variant - Line style (solid, dashed, dotted)
 * @param {string} props.color - Color preset (gray, blue, red, green) or any CSS color ('#cbd5e1')
 * @param {number|string} props.thickness - Line thickness (default 1px)
 * @param {string} props.className - Additional CSS classes for the outer wrapper
 *
 * Style props (see shared/styleProps.js): margin (spacing around the line), width,
 * height (vertical), ... style the divider.
 * Parts for `styles` / `classNames`: line, label.
 */
const Divider = ({
  orientation = 'horizontal',
  label,
  labelPosition = 'center',
  variant = 'solid',
  color = 'gray',
  thickness,
  className = '',
  ...props
}) => {
  const { style, stateClassName, part, rest: restProps } = splitStyleProps(props);

  const variantClasses = {
    solid: 'border-solid',
    dashed: 'border-dashed',
    dotted: 'border-dotted',
  };

  const colorClasses = {
    gray: 'border-gray-200',
    blue: 'border-blue-200',
    red: 'border-red-200',
    green: 'border-green-200',
  };

  // Anything that isn't a preset name is treated as a CSS color.
  const presetColor = colorClasses[color];
  const lineClasses = cx(variantClasses[variant] || variantClasses.solid, presetColor);
  const lineStyle = (side) => ({
    ...(presetColor ? {} : { borderColor: color }),
    ...(thickness !== undefined ? { [side]: toCssValue('borderWidth', thickness) } : {}),
  });

  if (orientation === 'vertical') {
    return (
      <div
        role="separator"
        aria-orientation="vertical"
        className={cx('inline-block self-stretch border-l', lineClasses, stateClassName, className)}
        style={{ ...lineStyle('borderLeftWidth'), ...style }}
        {...restProps}
      />
    );
  }

  if (label) {
    const leftLine = labelPosition !== 'left';
    const rightLine = labelPosition !== 'right';
    const line = (key) => (
      <span key={key} {...part('line', cx('flex-1 border-t', lineClasses), lineStyle('borderTopWidth'))} />
    );
    return (
      <div role="separator" className={cx('flex items-center gap-3', stateClassName, className)} style={style} {...restProps}>
        {leftLine && line('left')}
        <span {...part('label', 'text-sm text-gray-500 flex-shrink-0')}>{label}</span>
        {rightLine && line('right')}
      </div>
    );
  }

  return (
    <hr
      className={cx('border-t', lineClasses, stateClassName, className)}
      style={{ ...lineStyle('borderTopWidth'), ...style }}
      {...restProps}
    />
  );
};

export default Divider;
