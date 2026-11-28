import React from 'react';
import { splitStyleProps, cx, toCssValue } from '../shared/styleProps';

const CheckIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
  </svg>
);

const CIRCLE_CLASSES = {
  completed: 'bg-blue-600 border-blue-600 text-white',
  active: 'bg-white border-blue-600 text-blue-600',
  upcoming: 'bg-white border-gray-300 text-gray-400',
};

// Inline colors for a circle when the caller supplies activeColor/inactiveColor.
const circleColorStyle = (status, activeColor, inactiveColor) => {
  if (status === 'completed' && activeColor) return { backgroundColor: activeColor, borderColor: activeColor, color: '#fff' };
  if (status === 'active' && activeColor) return { borderColor: activeColor, color: activeColor };
  if (status === 'upcoming' && inactiveColor) return { borderColor: inactiveColor, color: inactiveColor };
  return {};
};

const StepCircle = ({ status, index, className = '', style }) => (
  <span
    className={cx(
      'flex items-center justify-center flex-shrink-0 rounded-full border-2 font-semibold text-sm transition-colors',
      !(style && style.width) && 'w-8 h-8',
      CIRCLE_CLASSES[status],
      className,
    )}
    style={style}
  >
    {status === 'completed' ? <CheckIcon /> : index + 1}
  </span>
);

/**
 * A highly reusable Stepper Component (multi-step flow indicator)
 *
 * @param {Object} props - Component properties
 * @param {Array} props.steps - Step definitions [{ key, label, description? }]
 * @param {number} props.currentStep - Index of the active step (0-indexed)
 * @param {Array} props.completedSteps - Explicit indices to mark completed, overriding the
 *   default "everything before currentStep is complete" behavior
 * @param {string} props.variant - Layout (horizontal, vertical)
 * @param {Function} props.onStepClick - (index) => void — if provided, steps become clickable
 * @param {string} props.className - Additional CSS classes for the outer wrapper
 * @param {string} props.activeColor - Any CSS color for completed/active steps and finished lines
 * @param {string} props.inactiveColor - Any CSS color for upcoming steps and unfinished lines
 * @param {number|string} props.circleSize - Size of the step circles (default 32px)
 *
 * Style props (see shared/styleProps.js): width, bgColor, padding, margin, fontSize, ...
 * style the outer list.
 * Parts for `styles` / `classNames`: step, circle, circleCompleted, circleActive,
 * circleUpcoming, label, description, line.
 */
const Stepper = ({
  steps = [],
  currentStep = 0,
  completedSteps,
  variant = 'horizontal',
  onStepClick,
  className = '',
  activeColor,
  inactiveColor,
  circleSize,
  ...props
}) => {
  const { style, stateClassName, part, rest: restProps } = splitStyleProps(props);
  const listProps = { style, ...restProps };
  const circleSizeStyle = circleSize !== undefined
    ? { width: toCssValue('width', circleSize), height: toCssValue('height', circleSize) }
    : {};
  const statusPart = { completed: 'circleCompleted', active: 'circleActive', upcoming: 'circleUpcoming' };
  const circleProps = (status) => {
    const base = part('circle');
    const byStatus = part(statusPart[status]);
    return {
      className: cx(base.className, byStatus.className),
      style: { ...circleSizeStyle, ...circleColorStyle(status, activeColor, inactiveColor), ...base.style, ...byStatus.style },
    };
  };
  const lineStyle = (index) => {
    const color = isCompleted(index) ? activeColor : inactiveColor;
    return { ...(color ? { backgroundColor: color } : {}), ...part('line').style };
  };
  const isCompleted = (index) =>
    completedSteps ? completedSteps.includes(index) : index < currentStep;

  const getStatus = (index) => {
    if (isCompleted(index)) return 'completed';
    if (index === currentStep) return 'active';
    return 'upcoming';
  };

  const lineClasses = (index) => cx(isCompleted(index) ? 'bg-blue-600' : 'bg-gray-200', part('line').className);

  if (variant === 'vertical') {
    return (
      <ol className={cx(stateClassName, className)} {...listProps}>
        {steps.map((step, index) => {
          const status = getStatus(index);
          const isLast = index === steps.length - 1;
          const clickable = !!onStepClick;

          return (
            <li key={step.key} {...part('step', 'relative flex gap-4 pb-8 last:pb-0')}>
              {!isLast && (
                <span
                  className={cx('absolute -ml-px w-0.5 h-full', !circleSize && 'left-4 top-8', lineClasses(index))}
                  style={{
                    ...(circleSize !== undefined
                      ? { left: `calc(${toCssValue('width', circleSize)} / 2)`, top: toCssValue('height', circleSize) }
                      : {}),
                    ...lineStyle(index),
                  }}
                />
              )}
              <button
                type="button"
                disabled={!clickable}
                onClick={() => onStepClick?.(index)}
                className={`relative z-10 ${clickable ? 'cursor-pointer' : 'cursor-default'}`}
                aria-current={status === 'active' ? 'step' : undefined}
              >
                <StepCircle status={status} index={index} {...circleProps(status)} />
              </button>
              <div className="pt-1">
                <p {...part('label', cx('text-sm font-medium', status === 'upcoming' ? 'text-gray-400' : 'text-gray-900'))}>
                  {step.label}
                </p>
                {step.description && <p {...part('description', 'text-sm text-gray-500 mt-0.5')}>{step.description}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    );
  }

  return (
    <ol className={cx('flex items-start', stateClassName, className)} {...listProps}>
      {steps.map((step, index) => {
        const status = getStatus(index);
        const isLast = index === steps.length - 1;
        const clickable = !!onStepClick;

        return (
          <li key={step.key} {...part('step', cx('flex items-center', !isLast && 'flex-1'))}>
            <div className="flex flex-col items-center text-center">
              <button
                type="button"
                disabled={!clickable}
                onClick={() => onStepClick?.(index)}
                className={clickable ? 'cursor-pointer' : 'cursor-default'}
                aria-current={status === 'active' ? 'step' : undefined}
              >
                <StepCircle status={status} index={index} {...circleProps(status)} />
              </button>
              <p {...part('label', cx('mt-2 text-xs font-medium max-w-[6rem]', status === 'upcoming' ? 'text-gray-400' : 'text-gray-900'))}>
                {step.label}
              </p>
              {step.description && <p {...part('description', 'text-xs text-gray-500 mt-0.5 max-w-[6rem]')}>{step.description}</p>}
            </div>
            {!isLast && <span className={cx('flex-1 h-0.5 mx-2 mt-[-1.25rem]', lineClasses(index))} style={lineStyle(index)} />}
          </li>
        );
      })}
    </ol>
  );
};

export default Stepper;
