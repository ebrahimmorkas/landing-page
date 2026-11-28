import React, { useState } from 'react';
import { splitStyleProps, cx } from '../shared/styleProps';

/**
 * A highly reusable Input Field Component
 * 
 * @param {Object} props - Component properties
 * @param {string} props.type - Input type (text, password, email, number, tel, etc.)
 * @param {boolean} props.disabled - Enable/disable the input field
 * @param {string} props.placeholder - Placeholder text
 * @param {number} props.minLength - Minimum character length
 * @param {number} props.maxLength - Maximum character length
 * @param {string} props.defaultValue - Default value for the input
 * @param {string} props.value - Controlled value (for controlled components)
 * @param {Function} props.onChange - Change handler function
 * @param {Function} props.onBlur - Blur handler function
 * @param {Array} props.validations - Array of validation functions
 * @param {string} props.className - Additional CSS classes for styling
 * @param {string} props.label - Label text for the input
 * @param {string} props.name - Input name attribute
 * @param {string} props.id - Input id attribute
 * @param {boolean} props.required - Whether field is required
 * @param {boolean} props.showError - Whether to display error messages
 * @param {string} props.errorClassName - Custom class for error messages
 * @param {string} props.pattern - HTML5 pattern attribute
 * @param {string} props.error - Externally-controlled error message (e.g. from a parent
 *   form's submit-time validation). Shown immediately regardless of touched/blur state,
 *   unlike the internal per-keystroke `validations` errors below.
 * @param {string} props.helperText - Hint shown under the field when there is no error
 *
 * Style props (see shared/styleProps.js): width/minWidth/maxWidth/margin size the
 * whole field (label + input + error); height, bgColor, textColor, borderColor,
 * borderRadius, fontSize, padding, focusColor, placeholderColor, ... style the input.
 * Parts for `styles` / `classNames`: wrapper, label, requiredMark, input, error, helperText.
 */
const InputField = ({
  type = 'text',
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
  pattern = null,
  error: externalError = '',
  helperText = '',
  ...props
}) => {
  const { outerStyle, innerStyle, stateClassName, part, rest: restProps } = splitStyleProps(props);

  // Internal state for uncontrolled component and error handling
  const [internalValue, setInternalValue] = useState(defaultValue);
  const [internalError, setError] = useState('');
  const [touched, setTouched] = useState(false);

  // An external error always wins and shows immediately; the internal
  // per-keystroke validation error only shows once the field has been touched.
  const error = externalError || (touched ? internalError : '');

  // Determine if component is controlled or uncontrolled
  const isControlled = value !== undefined;
  const currentValue = isControlled ? value : internalValue;

  /**
   * Validates the input value against all validation rules
   * @param {string} val - Value to validate
   * @returns {string} Error message or empty string
   */
  const validateInput = (val) => {
    // Required field validation
    const text = val === null || val === undefined ? '' : String(val);
    if (required && !text.trim()) {
      return 'This field is required';
    }

    // Min length validation
    if (minLength && text.length < minLength && text.length > 0) {
      return `Minimum ${minLength} characters required`;
    }

    // Max length validation
    if (maxLength && text.length > maxLength) {
      return `Maximum ${maxLength} characters allowed`;
    }

    // Custom validations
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

  /**
   * Handles input change events
   */
  const handleChange = (e) => {
    const newValue = e.target.value;

    // Update internal state for uncontrolled component
    if (!isControlled) {
      setInternalValue(newValue);
    }

    // Validate on change if field has been touched
    if (touched) {
      const validationError = validateInput(newValue);
      setError(validationError);
    }

    // Call parent onChange if provided
    if (onChange) {
      onChange(e);
    }
  };

  /**
   * Handles input blur events
   */
  const handleBlur = (e) => {
    setTouched(true);
    const validationError = validateInput(e.target.value);
    setError(validationError);

    // Call parent onBlur if provided
    if (onBlur) {
      onBlur(e);
    }
  };

  // Default Tailwind classes
  const defaultClasses = 'w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all duration-200';
  
  // Error state classes (a custom focusColor/borderColor never hides the error state)
  const errorClasses = error ? 'border-red-500 focus:ring-red-500' : 'border-gray-300';
  const inputStyle = error ? { ...innerStyle, borderColor: undefined, '--ui-focus': undefined } : innerStyle;
  const stateClasses = error ? stateClassName.replace('ui-focus', '') : stateClassName;
  
  // Disabled state classes
  const disabledClasses = disabled ? 'bg-gray-100 cursor-not-allowed opacity-60' : 'bg-white';

  // Combined classes
  const inputClasses = cx(defaultClasses, errorClasses, disabledClasses, stateClasses, className);
  const inputPart = part('input', inputClasses, inputStyle);

  return (
    <div {...part('wrapper', 'w-full', outerStyle)}>
      {/* Label */}
      {label && (
        <label
          htmlFor={id || name}
          {...part('label', 'block text-sm font-medium text-gray-700 mb-1')}
        >
          {label}
          {required && <span {...part('requiredMark', 'text-red-500 ml-1')}>*</span>}
        </label>
      )}

      {/* Input Field */}
      <input
        type={type}
        id={id || name}
        name={name}
        value={currentValue}
        onChange={handleChange}
        onBlur={handleBlur}
        placeholder={placeholder}
        disabled={disabled}
        required={required}
        minLength={minLength}
        maxLength={maxLength}
        pattern={pattern}
        className={inputPart.className}
        style={inputPart.style}
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={error ? `${id || name}-error` : undefined}
        {...restProps}
      />

      {/* Error Message */}
      {showError && error && (
        <p
          id={`${id || name}-error`}
          {...part('error', cx('mt-1 text-sm text-red-600', errorClassName))}
          role="alert"
        >
          {error}
        </p>
      )}

      {/* Helper text */}
      {helperText && !(showError && error) && (
        <p {...part('helperText', 'mt-1 text-sm text-gray-500')}>{helperText}</p>
      )}
    </div>
  );
};

export default InputField;
