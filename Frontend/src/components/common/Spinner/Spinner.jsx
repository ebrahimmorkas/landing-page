import React from 'react';
import { splitStyleProps, cx, toCssValue } from '../shared/styleProps';

/**
 * A highly reusable loading Spinner Component
 *
 * @param {Object} props - Component properties
 * @param {string} props.size - Spinner size preset (xs, sm, md, lg, xl)
 * @param {number|string} props.spinnerSize - Exact size (overrides `size`), e.g. 40 or '3rem'
 * @param {string} props.color - Color preset (blue, gray, white, green, red, current) or any CSS color ('#e11d48')
 * @param {string} props.label - Visually-hidden accessible label
 * @param {boolean} props.fullScreen - Center the spinner in a full-viewport overlay
 * @param {string} props.overlayColor - Background of the full-screen overlay
 * @param {string} props.className - Additional CSS classes for the <svg>
 *
 * Style props (see shared/styleProps.js): margin, opacity, ... style the <svg>.
 * Parts for `styles` / `classNames`: overlay.
 */
const Spinner = ({
  size = 'md',
  spinnerSize,
  color = 'blue',
  label = 'Loading',
  fullScreen = false,
  overlayColor,
  className = '',
  ...props
}) => {
  const { style, stateClassName, part, rest: restProps } = splitStyleProps(props);

  const sizeClasses = {
    xs: 'h-3 w-3',
    sm: 'h-4 w-4',
    md: 'h-6 w-6',
    lg: 'h-8 w-8',
    xl: 'h-12 w-12',
  };

  const colorClasses = {
    blue: 'text-blue-600',
    gray: 'text-gray-500',
    white: 'text-white',
    green: 'text-green-600',
    red: 'text-red-600',
    current: 'text-current',
  };

  // Anything that isn't a preset name is treated as a CSS color.
  const presetColor = colorClasses[color];
  const svgStyle = {
    ...(spinnerSize !== undefined ? { width: toCssValue('width', spinnerSize), height: toCssValue('height', spinnerSize) } : {}),
    ...(presetColor ? {} : { color }),
    ...style,
  };

  const spinner = (
    <svg
      className={cx('animate-spin', spinnerSize === undefined && (sizeClasses[size] || sizeClasses.md), presetColor, stateClassName, className)}
      style={svgStyle}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      role="status"
      aria-label={label}
      {...restProps}
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
      {label && <title>{label}</title>}
    </svg>
  );

  if (!fullScreen) return spinner;

  return (
    <div
      {...part(
        'overlay',
        cx('fixed inset-0 z-50 flex items-center justify-center', !overlayColor && 'bg-white/70'),
        overlayColor ? { backgroundColor: overlayColor } : undefined,
      )}
    >
      {spinner}
    </div>
  );
};

export default Spinner;
