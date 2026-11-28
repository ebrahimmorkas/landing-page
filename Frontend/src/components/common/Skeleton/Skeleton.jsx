import React from 'react';
import { splitStyleProps, cx, toCssValue } from '../shared/styleProps';

/**
 * A highly reusable Skeleton loading-placeholder Component
 * A generic primitive for building custom loading states anywhere —
 * Card's built-in `loading` skeleton is a fixed composition of this same idea.
 *
 * @param {Object} props - Component properties
 * @param {string} props.variant - Shape (text, circle, rect)
 * @param {number|string} props.width - Width (e.g. 120, '100%', '10rem')
 * @param {number|string} props.height - Height (rect/circle; for text it is each line's height)
 * @param {number} props.lines - Number of lines to render for the 'text' variant
 * @param {number|string} props.lineGap - Space between text lines (default 0.5rem)
 * @param {string} props.lastLineWidth - Width of the last line when lines > 1 (default '60%')
 * @param {boolean} props.animate - Enable the pulse animation
 * @param {string} props.color - Placeholder color (default light gray)
 * @param {string} props.className - Additional CSS classes
 *
 * Style props (see shared/styleProps.js): borderRadius, margin, ... style the shape(s).
 * Parts for `styles` / `classNames`: line (text variant).
 */
const Skeleton = ({
  variant = 'text',
  width,
  height,
  lines = 1,
  lineGap,
  lastLineWidth = '60%',
  animate = true,
  color,
  className = '',
  ...props
}) => {
  const { style, stateClassName, part, rest: restProps } = splitStyleProps(props);
  const baseClass = cx(!color && 'bg-gray-200', animate && 'animate-pulse');
  const colorStyle = color ? { backgroundColor: color } : {};
  const w = width !== undefined ? toCssValue('width', width) : undefined;
  const h = height !== undefined ? toCssValue('height', height) : undefined;

  if (variant === 'circle') {
    const size = h || w || '2.5rem';
    return (
      <span
        className={cx('inline-block rounded-full', baseClass, stateClassName, className)}
        style={{ width: size, height: size, ...colorStyle, ...style }}
        {...restProps}
      />
    );
  }

  if (variant === 'rect') {
    return (
      <span
        className={cx('block rounded-md', baseClass, stateClassName, className)}
        style={{ width: w || '100%', height: h || '6rem', ...colorStyle, ...style }}
        {...restProps}
      />
    );
  }

  // text variant: a stack of lines, last one shorter for a natural look
  return (
    <span
      className={cx('flex flex-col', lineGap === undefined && 'gap-2', className)}
      style={lineGap !== undefined ? { gap: toCssValue('gap', lineGap) } : undefined}
      {...restProps}
    >
      {Array.from({ length: lines }).map((_, i) => (
        <span
          key={i}
          {...part('line', cx('block rounded', !h && 'h-3', baseClass, stateClassName), {
            width: i === lines - 1 && lines > 1 ? lastLineWidth : w || '100%',
            ...(h ? { height: h } : {}),
            ...colorStyle,
            ...style,
          })}
        />
      ))}
    </span>
  );
};

export default Skeleton;
