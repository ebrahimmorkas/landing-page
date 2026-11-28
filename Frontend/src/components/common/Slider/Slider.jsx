import React, { useState } from 'react';
import { splitStyleProps, cx, toCssValue } from '../shared/styleProps';

const ACCENT_CLASSES = {
  blue: 'accent-blue-600',
  green: 'accent-green-600',
  red: 'accent-red-600',
  purple: 'accent-purple-600',
};

const FILL_CLASSES = {
  blue: 'bg-blue-600',
  green: 'bg-green-600',
  red: 'bg-red-600',
  purple: 'bg-purple-600',
};

const THUMB_POINTER_EVENTS =
  '[&::-webkit-slider-thumb]:pointer-events-auto [&::-moz-range-thumb]:pointer-events-auto';

/**
 * A highly reusable Slider (range input) Component
 * Supports a single value, or a dual-thumb range via `range`.
 *
 * @param {Object} props - Component properties
 * @param {number|number[]} props.value - Controlled value: a number, or [min, max] when `range` is true
 * @param {number|number[]} props.defaultValue - Default value (uncontrolled)
 * @param {number} props.min - Minimum value
 * @param {number} props.max - Maximum value
 * @param {number} props.step - Step increment
 * @param {Function} props.onChange - (value) => void
 * @param {boolean} props.range - Enable dual-thumb range mode
 * @param {boolean} props.disabled - Disable the slider
 * @param {string} props.label - Label text above the slider
 * @param {boolean} props.showValue - Show the current value(s) next to the label
 * @param {Function} props.formatValue - (value) => string used for the shown value(s), e.g. v => `$${v}`
 * @param {Array} props.marks - Tick marks [{ value, label }]
 * @param {string} props.color - Accent color preset (blue, green, red, purple)
 * @param {string} props.activeColor - Any CSS color for the thumb/filled part (overrides `color`)
 * @param {string} props.trackColor - Color of the unfilled track
 * @param {number|string} props.trackHeight - Track thickness (default 6px)
 * @param {string} props.className - Additional CSS classes for the outer wrapper
 *
 * Style props (width, margin, bgColor, padding, ...) style the outer wrapper.
 * Parts for `styles` / `classNames`: header, label, value, track, fill, input, marks, mark.
 */
const Slider = ({
  value,
  defaultValue,
  min = 0,
  max = 100,
  step = 1,
  onChange,
  range = false,
  disabled = false,
  label = '',
  showValue = false,
  formatValue = (v) => v,
  marks = [],
  color = 'blue',
  activeColor,
  trackColor,
  trackHeight,
  className = '',
  ...props
}) => {
  const { style, stateClassName, part, rest: restProps } = splitStyleProps(props);
  const [internalValue, setInternalValue] = useState(
    defaultValue ?? (range ? [min, max] : min)
  );

  const isControlled = value !== undefined;
  const currentValue = isControlled ? value : internalValue;

  const update = (next) => {
    if (!isControlled) setInternalValue(next);
    onChange?.(next);
  };

  const percentOf = (v) => ((v - min) / (max - min)) * 100;

  const accentClass = activeColor ? '' : ACCENT_CLASSES[color] || ACCENT_CLASSES.blue;
  const accentStyle = activeColor ? { accentColor: activeColor } : {};
  const thickness = trackHeight !== undefined ? toCssValue('height', trackHeight) : undefined;

  const header = (label || showValue) && (
    <div {...part('header', 'flex justify-between mb-2')}>
      {label && <span {...part('label', 'text-sm font-medium text-gray-700')}>{label}</span>}
      {showValue && (
        <span {...part('value', 'text-sm text-gray-500')}>
          {range ? (
            <>
              {formatValue(currentValue[0])} &ndash; {formatValue(currentValue[1])}
            </>
          ) : (
            formatValue(currentValue)
          )}
        </span>
      )}
    </div>
  );

  const markList = marks.length > 0 && (
    <div {...part('marks', 'relative h-5 mt-1')}>
      {marks.map((mark) => (
        <span
          key={mark.value}
          {...part('mark', 'absolute text-xs text-gray-400 -translate-x-1/2', { left: `${percentOf(mark.value)}%` })}
        >
          {mark.label ?? mark.value}
        </span>
      ))}
    </div>
  );

  const wrapperProps = { className: cx(stateClassName, className), style, ...restProps };

  if (range) {
    const [lo, hi] = currentValue;

    const handleLoChange = (e) => {
      const next = Math.min(Number(e.target.value), hi);
      update([next, hi]);
    };
    const handleHiChange = (e) => {
      const next = Math.max(Number(e.target.value), lo);
      update([lo, next]);
    };

    const thumbInputClasses = cx(
      'absolute inset-0 w-full appearance-none bg-transparent pointer-events-none',
      THUMB_POINTER_EVENTS,
      accentClass,
      'disabled:opacity-50',
    );

    return (
      <div {...wrapperProps}>
        {header}

        <div className="relative h-5 flex items-center">
          <div
            {...part('track', cx('absolute inset-x-0 rounded-full', !thickness && 'h-1.5', !trackColor && 'bg-gray-200'), {
              ...(thickness ? { height: thickness } : {}),
              ...(trackColor ? { backgroundColor: trackColor } : {}),
            })}
          />
          <div
            {...part('fill', cx('absolute rounded-full', !thickness && 'h-1.5', !activeColor && (FILL_CLASSES[color] || FILL_CLASSES.blue)), {
              left: `${percentOf(lo)}%`,
              right: `${100 - percentOf(hi)}%`,
              ...(thickness ? { height: thickness } : {}),
              ...(activeColor ? { backgroundColor: activeColor } : {}),
            })}
          />
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={lo}
            disabled={disabled}
            onChange={handleLoChange}
            aria-label={label ? `${label} minimum` : 'Minimum value'}
            {...part('input', thumbInputClasses, accentStyle)}
          />
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={hi}
            disabled={disabled}
            onChange={handleHiChange}
            aria-label={label ? `${label} maximum` : 'Maximum value'}
            {...part('input', thumbInputClasses, accentStyle)}
          />
        </div>

        {markList}
      </div>
    );
  }

  const handleChange = (e) => update(Number(e.target.value));

  return (
    <div {...wrapperProps}>
      {header}

      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={currentValue}
        disabled={disabled}
        onChange={handleChange}
        aria-label={label || 'Slider'}
        {...part(
          'input',
          cx(
            'w-full rounded-full appearance-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
            !thickness && 'h-1.5',
            !trackColor && 'bg-gray-200',
            accentClass,
          ),
          {
            ...accentStyle,
            ...(thickness ? { height: thickness } : {}),
            ...(trackColor ? { backgroundColor: trackColor } : {}),
          },
        )}
      />

      {markList}
    </div>
  );
};

export default Slider;
