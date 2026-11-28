import React, { useState } from 'react';
import { splitStyleProps, cx } from '../shared/styleProps';

/**
 * A highly reusable TextArea Component
 * Mirrors InputField's validation and controlled/uncontrolled behavior.
 *
 * @param {Object} props - Component properties
 * @param {boolean} props.disabled - Enable/disable the textarea
 * @param {string} props.placeholder - Placeholder text
 * @param {number} props.minLength - Minimum character length
 * @param {number} props.maxLength - Maximum character length
 * @param {string} props.defaultValue - Default value for the textarea
 * @param {string} props.value - Controlled value (for controlled components)
 * @param {Function} props.onChange - Change handler function
 * @param {Function} props.onBlur - Blur handler function
 * @param {Array} props.validations - Array of validation functions
 * @param {string} props.className - Additional CSS classes for styling
 * @param {string} props.label - Label text for the textarea
 * @param {string} props.name - Textarea name attribute
 * @param {string} props.id - Textarea id attribute
 * @param {boolean} props.required - Whether field is required
 * @param {boolean} props.showError - Whether to display error messages
 * @param {string} props.errorClassName - Custom class for error messages
 * @param {number} props.rows - Number of visible text rows
 * @param {boolean} props.autoResize - Grow the textarea height with its content
 * @param {boolean} props.showCharCount - Show a "current/max" character counter
 * @param {string} props.helperText - Hint shown under the field when there is no error
 * @param {string} props.error - Externally-controlled error message, shown immediately
 *
 * Style props (see shared/styleProps.js): width/minWidth/maxWidth/margin size the
 * whole field; height, bgColor, textColor, borderColor, borderRadius, fontSize,
 * padding, focusColor, placeholderColor, ... style the textarea itself.
 * Parts for `styles` / `classNames`: wrapper, label, requiredMark, textarea, error,
 * helperText, charCount.
 */
const TextArea = ({
  disabled = false,
  placeholder = '',
  minLength = null,
  maxLength = null,
  defaultValue = '',
  value,
  onChange,
  onBlur,
  validations = [],
  className = '',
  label = '',
  name = '',
  id = '',
  required = false,
  showError = true,
  errorClassName = '',
  rows = 4,
  autoResize = false,
  showCharCount = false,
  helperText = '',
  error: externalError = '',
  ...props
}) => {
  const { outerStyle, innerStyle, stateClassName, part, rest: restProps } = splitStyleProps(props);
  const [internalValue, setInternalValue] = useState(defaultValue);
  const [internalError, setError] = useState('');
  const [touched, setTouched] = useState(false);
  // An external error (e.g. from Form's submit-time validation) always wins and shows
  // immediately; the internal validation error only shows once the field is touched.
  const error = externalError || (touched ? internalError : '');

  const isControlled = value !== undefined;
  const currentValue = isControlled ? value : internalValue;

  const validateInput = (val) => {
    const text = val === null || val === undefined ? '' : String(val);
    if (required && !text.trim()) {
      return 'This field is required';
    }
    if (minLength && text.length < minLength && text.length > 0) {
      return `Minimum ${minLength} characters required`;
    }
    if (maxLength && text.length > maxLength) {
      return `Maximum ${maxLength} characters allowed`;
    }
    if (validations && validations.length > 0) {
      for (let validation of validations) {
        const validationResult = validation(val);
        if (validationResult !== true) {
          return validationResult;
        }
      }
    }
    return '';
  };

  const handleChange = (e) => {
    const newValue = e.target.value;

    if (autoResize) {
      e.target.style.height = 'auto';
      e.target.style.height = `${e.target.scrollHeight}px`;
    }

    if (!isControlled) {
      setInternalValue(newValue);
    }

    if (touched) {
      setError(validateInput(newValue));
    }

    if (onChange) {
      onChange(e);
    }
  };

  const handleBlur = (e) => {
    setTouched(true);
    setError(validateInput(e.target.value));

    if (onBlur) {
      onBlur(e);
    }
  };

  const defaultClasses = 'px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all duration-200';
  const errorClasses = error ? 'border-red-500 focus:ring-red-500' : 'border-gray-300';
  const disabledClasses = disabled ? 'bg-gray-100 cursor-not-allowed opacity-60' : 'bg-white';
  const resizeClasses = autoResize ? 'resize-none overflow-hidden' : 'resize-y';

  const hasError = Boolean(error);
  const textareaStyle = hasError ? { ...innerStyle, borderColor: undefined, '--ui-focus': undefined } : innerStyle;
  const stateClasses = hasError ? stateClassName.replace('ui-focus', '') : stateClassName;
  const textareaPart = part(
    'textarea',
    cx(defaultClasses, errorClasses, disabledClasses, resizeClasses, 'w-full', stateClasses, className),
    textareaStyle,
  );
  const charCount = currentValue === null || currentValue === undefined ? 0 : String(currentValue).length;

  return (
    <div {...part('wrapper', 'w-full', outerStyle)}>
      {/* Label */}
      {label && (
        <label htmlFor={id || name} {...part('label', 'block text-sm font-medium text-gray-700 mb-1')}>
          {label}
          {required && <span {...part('requiredMark', 'text-red-500 ml-1')}>*</span>}
        </label>
      )}

      {/* TextArea */}
      <textarea
        id={id || name}
        name={name}
        rows={rows}
        value={currentValue}
        onChange={handleChange}
        onBlur={handleBlur}
        placeholder={placeholder}
        disabled={disabled}
        required={required}
        minLength={minLength}
        maxLength={maxLength}
        className={textareaPart.className}
        style={textareaPart.style}
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={error ? `${id || name}-error` : undefined}
        {...restProps}
      />

      {/* Footer row: error message + char count */}
      <div className="flex items-start justify-between mt-1">
        {showError && error ? (
          <p id={`${id || name}-error`} {...part('error', cx('text-sm text-red-600', errorClassName))} role="alert">
            {error}
          </p>
        ) : helperText ? (
          <p {...part('helperText', 'text-sm text-gray-500')}>{helperText}</p>
        ) : (
          <span />
        )}

        {showCharCount && maxLength && (
          <span {...part('charCount', `text-xs ${charCount > maxLength ? 'text-red-600' : 'text-gray-400'}`)}>
            {charCount}/{maxLength}
          </span>
        )}
      </div>
    </div>
  );
};

export default TextArea;
