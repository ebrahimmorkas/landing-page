import React, { useId, useState } from 'react';
import { splitStyleProps, splitTextStyle, cx } from '../shared/styleProps';

/**
 * A highly reusable Switch (toggle) Component
 *
 * @param {Object} props - Component properties
 * @param {boolean} props.checked - Controlled checked state
 * @param {boolean} props.defaultChecked - Default checked state (uncontrolled)
 * @param {Function} props.onChange - Change handler function (event) => void
 * @param {boolean} props.disabled - Enable/disable the switch
 * @param {string} props.label - Label text shown next to the switch
 * @param {string} props.description - Secondary helper text shown under the label
 * @param {string} props.labelPosition - Where the label renders relative to the switch (left, right)
 * @param {string} props.name - Input name attribute
 * @param {string} props.id - Input id attribute
 * @param {string} props.size - Switch size (sm, md, lg)
 * @param {string} props.color - Active track color preset (blue, green, red, purple)
 * @param {string} props.activeColor - Any CSS color for the track when on (overrides `color`)
 * @param {string} props.inactiveColor - Any CSS color for the track when off
 * @param {string} props.thumbColor - Color of the round thumb
 * @param {number} props.trackWidth - Exact track width in px (use with trackHeight; overrides `size`)
 * @param {number} props.trackHeight - Exact track height in px; the thumb is sized to fit
 * @param {string} props.className - Additional CSS classes for the track
 *
 * Style props: textColor, fontSize, ... style the label; width, margin, bgColor,
 * padding, border*, ... style the row.
 * Parts for `styles` / `classNames`: wrapper, track, thumb, textBlock, label, description.
 */
const Switch = ({
  checked,
  defaultChecked = false,
  onChange,
  disabled = false,
  label = '',
  description = '',
  labelPosition = 'right',
  name = '',
  id = '',
  size = 'md',
  color = 'blue',
  activeColor,
  inactiveColor,
  thumbColor,
  trackWidth,
  trackHeight,
  className = '',
  ...props
}) => {
  const { style, stateClassName, part, rest: restProps } = splitStyleProps(props);
  const { text: textStyle, box: boxStyle } = splitTextStyle(style);
  const [internalChecked, setInternalChecked] = useState(defaultChecked);
  // The label targets the button by id, so it needs one even when no id/name is given
  const autoId = useId();
  const switchId = id || name || autoId;

  const isControlled = checked !== undefined;
  const currentChecked = isControlled ? checked : internalChecked;

  const handleToggle = () => {
    if (disabled) return;

    const nextChecked = !currentChecked;
    if (!isControlled) {
      setInternalChecked(nextChecked);
    }
    if (onChange) {
      onChange({ target: { checked: nextChecked, name } });
    }
  };

  const sizeClasses = {
    sm: { track: 'w-8 h-4.5', thumb: 'h-3.5 w-3.5', translate: 'translate-x-3.5' },
    md: { track: 'w-11 h-6', thumb: 'h-5 w-5', translate: 'translate-x-5' },
    lg: { track: 'w-14 h-7', thumb: 'h-6 w-6', translate: 'translate-x-7' },
  };

  const colorClasses = {
    blue: 'bg-blue-600',
    green: 'bg-green-600',
    red: 'bg-red-600',
    purple: 'bg-purple-600',
  };

  // Exact pixel dimensions: thumb fits the track with a 2px inset on each side.
  const customSize = Boolean(trackWidth && trackHeight);
  const thumbPx = customSize ? trackHeight - 4 : 0;
  const { track, thumb, translate } = sizeClasses[size] || sizeClasses.md;

  const trackColor = currentChecked ? activeColor : inactiveColor;
  const trackClasses = cx(
    !customSize && track,
    'relative inline-flex flex-shrink-0 items-center rounded-full',
    'transition-colors duration-200 ease-in-out',
    'focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2',
    !trackColor && (currentChecked ? colorClasses[color] || colorClasses.blue : 'bg-gray-300'),
    disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
    className,
  );
  const trackStyle = {
    ...(customSize ? { width: trackWidth, height: trackHeight } : {}),
    ...(trackColor ? { backgroundColor: trackColor } : {}),
  };

  const thumbClasses = cx(
    !customSize && thumb,
    'inline-block transform rounded-full bg-white shadow ring-0 transition-transform duration-200 ease-in-out',
    !customSize && (currentChecked ? translate : 'translate-x-0.5'),
  );
  const thumbStyle = {
    ...(customSize
      ? {
          width: thumbPx,
          height: thumbPx,
          transform: `translateX(${currentChecked ? trackWidth - thumbPx - 2 : 2}px)`,
        }
      : {}),
    ...(thumbColor ? { backgroundColor: thumbColor } : {}),
  };

  const switchButton = (
    <button
      type="button"
      role="switch"
      id={switchId}
      aria-checked={currentChecked}
      aria-label={!label ? 'Toggle' : undefined}
      disabled={disabled}
      onClick={handleToggle}
      {...part('track', trackClasses, trackStyle)}
      {...restProps}
    >
      <span {...part('thumb', thumbClasses, thumbStyle)} />
    </button>
  );

  const textBlock = (label || description) && (
    <div {...part('textBlock', labelPosition === 'left' ? 'mr-3' : 'ml-3')}>
      {label && (
        <label
          htmlFor={switchId}
          {...part(
            'label',
            cx('block text-sm font-medium text-gray-700', disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'),
            textStyle,
          )}
        >
          {label}
        </label>
      )}
      {description && <p {...part('description', 'text-sm text-gray-500')}>{description}</p>}
    </div>
  );

  return (
    <div {...part('wrapper', cx('inline-flex items-center', stateClassName), boxStyle)}>
      {labelPosition === 'left' && textBlock}
      {switchButton}
      {labelPosition !== 'left' && textBlock}
    </div>
  );
};

export default Switch;
