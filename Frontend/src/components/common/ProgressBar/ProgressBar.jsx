import React from 'react';
import { splitStyleProps, cx, toCssValue } from '../shared/styleProps';

const COLOR_CLASSES = {
  blue: 'bg-blue-600',
  green: 'bg-green-600',
  red: 'bg-red-600',
  yellow: 'bg-yellow-500',
  purple: 'bg-purple-600',
};

const STROKE_COLORS = {
  blue: '#2563eb',
  green: '#16a34a',
  red: '#dc2626',
  yellow: '#eab308',
  purple: '#9333ea',
};

const STRIPES =
  'bg-[length:1rem_1rem] bg-[linear-gradient(45deg,rgba(255,255,255,0.15)_25%,transparent_25%,transparent_50%,rgba(255,255,255,0.15)_50%,rgba(255,255,255,0.15)_75%,transparent_75%,transparent)]';

/**
 * A highly reusable determinate Progress Bar Component (linear or circular)
 *
 * @param {Object} props - Component properties
 * @param {number} props.value - Current progress value
 * @param {number} props.max - Value representing 100%
 * @param {string} props.variant - Display style (linear, circular)
 * @param {string} props.size - Thickness (linear) or diameter (circular): sm, md, lg
 * @param {string} props.color - Fill color preset (blue, green, red, yellow, purple)
 * @param {string} props.fillColor - Any CSS color for the fill (overrides `color`)
 * @param {string} props.trackColor - Any CSS color for the empty track
 * @param {number|string} props.thickness - Exact bar height (linear) or stroke width in px (circular)
 * @param {number} props.diameter - Exact circle diameter in px (circular)
 * @param {boolean} props.showLabel - Show the percentage as text
 * @param {string} props.label - Custom label text, overriding the default "N%"
 * @param {string} props.labelPosition - Where the linear label sits (top, inside)
 * @param {boolean} props.striped - Diagonal stripe texture (linear only)
 * @param {string} props.className - Additional CSS classes for the outer wrapper
 *
 * Style props (see shared/styleProps.js): width, margin, padding, bgColor, ... style the
 * outer wrapper.
 * Parts for `styles` / `classNames`: track, fill, label.
 */
const ProgressBar = ({
  value = 0,
  max = 100,
  variant = 'linear',
  size = 'md',
  color = 'blue',
  fillColor,
  trackColor,
  thickness,
  diameter: customDiameter,
  showLabel = false,
  label,
  labelPosition = 'top',
  striped = false,
  className = '',
  ...props
}) => {
  const { style, stateClassName, part, rest: restProps } = splitStyleProps(props);
  const percent = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  const displayLabel = label ?? `${Math.round(percent)}%`;
  const ariaProps = {
    role: 'progressbar',
    'aria-valuenow': Math.round(percent),
    'aria-valuemin': 0,
    'aria-valuemax': 100,
  };

  if (variant === 'circular') {
    const diameterMap = { sm: 40, md: 64, lg: 96 };
    const strokeMap = { sm: 4, md: 6, lg: 8 };
    const diameter = customDiameter || diameterMap[size] || diameterMap.md;
    const stroke = Number(thickness) || strokeMap[size] || strokeMap.md;
    const radius = (diameter - stroke) / 2;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference * (1 - percent / 100);

    return (
      <div
        className={cx('relative inline-flex items-center justify-center', stateClassName, className)}
        style={style}
        {...ariaProps}
        {...restProps}
      >
        <svg width={diameter} height={diameter} className="-rotate-90">
          <circle
            cx={diameter / 2}
            cy={diameter / 2}
            r={radius}
            stroke={trackColor || '#e5e7eb'}
            strokeWidth={stroke}
            fill="none"
            {...part('track')}
          />
          <circle
            cx={diameter / 2}
            cy={diameter / 2}
            r={radius}
            stroke={fillColor || STROKE_COLORS[color] || STROKE_COLORS.blue}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            {...part('fill', 'transition-[stroke-dashoffset] duration-300 ease-out')}
          />
        </svg>
        {showLabel && (
          <span {...part('label', 'absolute text-xs font-semibold text-gray-700')}>{displayLabel}</span>
        )}
      </div>
    );
  }

  const heightClasses = { sm: 'h-1.5', md: 'h-2.5', lg: 'h-4' };
  const labelInside = showLabel && labelPosition === 'inside';

  return (
    <div className={cx(stateClassName, className)} style={style} {...restProps}>
      {showLabel && !labelInside && (
        <div className="flex justify-end mb-1">
          <span {...part('label', 'text-xs font-medium text-gray-600')}>{displayLabel}</span>
        </div>
      )}
      <div
        {...part(
          'track',
          cx('w-full rounded-full overflow-hidden', thickness === undefined && (heightClasses[size] || heightClasses.md), !trackColor && 'bg-gray-200'),
          {
            ...(thickness !== undefined ? { height: toCssValue('height', thickness) } : {}),
            ...(trackColor ? { backgroundColor: trackColor } : {}),
          },
        )}
        {...ariaProps}
      >
        <div
          {...part(
            'fill',
            cx(
              'h-full rounded-full transition-all duration-300 ease-out',
              !fillColor && (COLOR_CLASSES[color] || COLOR_CLASSES.blue),
              striped && STRIPES,
              labelInside && 'flex items-center justify-end pr-2',
            ),
            { width: `${percent}%`, ...(fillColor ? { backgroundColor: fillColor } : {}) },
          )}
        >
          {labelInside && (
            <span {...part('label', 'text-[10px] font-semibold text-white leading-none')}>{displayLabel}</span>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProgressBar;
