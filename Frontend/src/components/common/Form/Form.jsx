import React, { useState } from 'react';
import InputField from '../InputField';
import TextArea from '../TextArea';
import Dropdown from '../DropDown';
import Checkbox from '../Checkbox';
import RadioGroup from '../Radio';
import Switch from '../Switch';
import DatePicker from '../DatePicker';
import Autocomplete from '../Autocomplete';
import Button from '../Buttons';
import { splitStyleProps, cx, STYLE_PROP_NAMES } from '../shared/styleProps';

// fieldDefaults go to every field type, so only props every component accepts are allowed there.
const UNIVERSAL_PROPS = new Set([...STYLE_PROP_NAMES, 'style', 'styles', 'classNames', 'disabled']);

// Keys of a field definition that Form itself consumes; everything else in the
// definition is passed straight through to the rendered component (style props,
// `multiple`, `searchable`, `rows`, `min`, `accentColor`, `styles`, ...).
const FORM_KEYS = new Set(['name', 'type', 'validations', 'required', 'hidden']);

const isEmptyValue = (value, type) => {
  if (type === 'checkbox' || type === 'switch') return !value;
  if (Array.isArray(value)) return value.length === 0;
  if (value instanceof Date) return Number.isNaN(value.getTime());
  return !String(value ?? '').trim();
};

/**
 * A form orchestrator that centralizes values/errors/touched state and
 * validate-all-on-submit, built on top of the reusable field components and the
 * shared utils/validations.js validators.
 *
 * Two ways to use it:
 * 1. Config-driven: pass `fields` and Form renders the inputs for you.
 * 2. Render-prop: pass a function as `children` for full control over layout,
 *    using any components you like.
 *
 * @param {Object} props - Component properties
 * @param {Array} props.fields - Field definitions for config-driven mode:
 *   [{ name, type, label, placeholder, required, validations, helperText, hidden, ...anyComponentProps }]
 *   type: 'text'|'email'|'password'|'number'|'tel'|'url'|'textarea'|'select'|'multiselect'|
 *         'checkbox'|'radio'|'switch'|'date'|'autocomplete'
 *   Every other key is forwarded to the component, so a field can carry
 *   `options`, `multiple`, `searchable`, `rows`, `width`, `bgColor`, `styles`, etc.
 *   `hidden` may be a boolean or (values) => boolean for conditional fields.
 * @param {Object} props.fieldDefaults - Style props applied to every field (overridden by the field's own), e.g.
 *   { height: 44, borderRadius: 8, focusColor: '#16a34a' }. Only the shared style props
 *   (plus styles, classNames, disabled) are used here, since every field type accepts them.
 * @param {Object} props.fieldTypeDefaults - Defaults per field type, for type-specific props, e.g.
 *   { checkbox: { accentColor: '#0f766e' }, select: { searchable: true }, textarea: { rows: 5 } }
 * @param {Function} props.children - Render prop: ({ values, errors, touched, submitAttempted, isSubmitting,
 *   setFieldValue, handleChange, handleBlur, handleSubmit, handleReset }) => ReactNode
 * @param {Object} props.initialValues - Initial values keyed by field name
 * @param {Object} props.validationSchema - Validators for render-prop mode: { fieldName: { required, validations } }
 * @param {Function} props.onSubmit - (values) => void | Promise, called only when validation passes
 * @param {string} props.submitLabel - Submit button text
 * @param {string} props.resetLabel - Reset button text
 * @param {boolean} props.showReset - Show a reset button next to submit
 * @param {Object} props.submitButtonProps - Extra props for the submit Button (variant, bgColor, width, ...)
 * @param {Object} props.resetButtonProps - Extra props for the reset Button
 * @param {string} props.requiredMessage - Message for an empty required field
 * @param {string} props.errorSummary - Message shown above the buttons after a failed submit ('' hides it)
 * @param {string} props.className - Additional CSS classes for the <form> element
 *
 * Style props (width, padding, bgColor, gap, border*, ...) style the <form>.
 * Parts for `styles` / `classNames`: errorSummary, actions, fieldError.
 */
const Form = ({
  fields = [],
  fieldDefaults = {},
  fieldTypeDefaults = {},
  children,
  initialValues = {},
  validationSchema = {},
  onSubmit,
  submitLabel = 'Submit',
  resetLabel = 'Reset',
  showReset = false,
  submitButtonProps = {},
  resetButtonProps = {},
  requiredMessage = 'This field is required',
  errorSummary = 'Please fix the highlighted fields before submitting.',
  className = '',
  ...props
}) => {
  const { style, stateClassName, part, rest: restProps } = splitStyleProps(props);
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isHidden = (field, currentValues) =>
    typeof field.hidden === 'function' ? field.hidden(currentValues) : Boolean(field.hidden);

  // Hidden fields are neither rendered nor validated.
  const schemaFor = (currentValues) =>
    fields.length > 0
      ? Object.fromEntries(fields.filter((f) => !isHidden(f, currentValues)).map((f) => [f.name, f]))
      : validationSchema;
  const schema = schemaFor(values);

  const validateField = (name, value) => {
    const rule = schema[name];
    if (!rule) return '';

    if (rule.required && isEmptyValue(value, rule.type)) {
      return requiredMessage;
    }

    if (rule.validations) {
      for (const validator of rule.validations) {
        const result = validator(value);
        if (result !== true) return result;
      }
    }

    return '';
  };

  const validateAll = () => {
    const nextErrors = {};
    Object.keys(schema).forEach((name) => {
      const message = validateField(name, values[name]);
      if (message) nextErrors[name] = message;
    });
    setErrors(nextErrors);
    return nextErrors;
  };

  const setFieldValue = (name, value) => {
    setValues((prev) => ({ ...prev, [name]: value }));
    if (touched[name] || submitAttempted) {
      setErrors((prev) => ({ ...prev, [name]: validateField(name, value) }));
    }
  };

  const handleChange = (name) => (eOrValue) => {
    const value =
      eOrValue && eOrValue.target
        ? eOrValue.target.type === 'checkbox' || (eOrValue.target.checked !== undefined && eOrValue.target.value === undefined)
          ? eOrValue.target.checked // native checkbox, or Switch's { target: { checked } }
          : eOrValue.target.value
        : eOrValue;
    setFieldValue(name, value);
  };

  const handleBlur = (name) => () => {
    setTouched((prev) => ({ ...prev, [name]: true }));
    setErrors((prev) => ({ ...prev, [name]: validateField(name, values[name]) }));
  };

  const handleReset = () => {
    setValues(initialValues);
    setErrors({});
    setTouched({});
    setSubmitAttempted(false);
  };

  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    setSubmitAttempted(true);
    setTouched(Object.fromEntries(Object.keys(schema).map((name) => [name, true])));

    const nextErrors = validateAll();
    if (Object.keys(nextErrors).length > 0) return;

    if (onSubmit) {
      setIsSubmitting(true);
      try {
        // Values of hidden fields are left out of what gets submitted.
        const visibleValues = fields.length > 0
          ? Object.fromEntries(Object.entries(values).filter(([name]) => name in schema || !fields.some((f) => f.name === name)))
          : values;
        await onSubmit(visibleValues);
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  const formApi = {
    values,
    errors,
    touched,
    submitAttempted,
    isSubmitting,
    setFieldValue,
    handleChange,
    handleBlur,
    handleSubmit,
    handleReset,
  };

  const displayError = (name) => (touched[name] || submitAttempted ? errors[name] : '');

  const renderField = (field) => {
    if (isHidden(field, values)) return null;

    const { name, type = 'text', required } = field;
    const value = values[name];
    const error = displayError(name) || '';
    // Precedence: universal defaults < per-type defaults < the field's own props.
    const universal = Object.fromEntries(Object.entries(fieldDefaults).filter(([key]) => UNIVERSAL_PROPS.has(key)));
    const passThrough = Object.fromEntries(
      Object.entries({ ...universal, ...fieldTypeDefaults[type], ...field }).filter(([key]) => !FORM_KEYS.has(key)),
    );
    const markTouched = () => handleBlur(name)();
    // Checkbox/Switch show helperText as their `description` instead.
    const { helperText: _helperText, ...toggleProps } = passThrough;

    switch (type) {
      case 'select':
      case 'multiselect': {
        const multiple = type === 'multiselect' || passThrough.multiple;
        return (
          <Dropdown
            key={name}
            {...passThrough}
            name={name}
            multiple={multiple}
            options={field.options || []}
            value={value ?? (multiple ? [] : '')}
            onChange={(val) => {
              setFieldValue(name, val);
              setTouched((prev) => ({ ...prev, [name]: true }));
            }}
            required={required}
            error={error}
          />
        );
      }

      case 'checkbox':
        return (
          <Checkbox
            key={name}
            description={field.helperText}
            {...toggleProps}
            name={name}
            checked={!!value}
            onChange={(e) => {
              setFieldValue(name, e.target.checked);
              markTouched();
            }}
            required={required}
            error={error}
          />
        );

      case 'switch':
        return (
          <div key={name}>
            <Switch
              description={field.helperText}
              {...toggleProps}
              name={name}
              checked={!!value}
              onChange={(e) => setFieldValue(name, e.target.checked)}
            />
            {error && <p {...part('fieldError', 'mt-1 text-sm text-red-600')} role="alert">{error}</p>}
          </div>
        );

      case 'radio':
        return (
          <RadioGroup
            key={name}
            {...passThrough}
            name={name}
            options={field.options || []}
            value={value ?? ''}
            onChange={(val) => setFieldValue(name, val)}
            required={required}
            error={error}
          />
        );

      case 'date':
        return (
          <DatePicker
            key={name}
            {...passThrough}
            name={name}
            value={value ?? null}
            onChange={(date) => {
              setFieldValue(name, date);
              setTouched((prev) => ({ ...prev, [name]: true }));
            }}
            required={required}
            error={error}
          />
        );

      case 'autocomplete':
        return (
          <Autocomplete
            key={name}
            {...passThrough}
            name={name}
            options={field.options || []}
            value={value ?? ''}
            onChange={(text) => setFieldValue(name, text)}
            required={required}
            error={error}
          />
        );

      case 'textarea':
        return (
          <TextArea
            key={name}
            {...passThrough}
            name={name}
            value={value ?? ''}
            onChange={handleChange(name)}
            onBlur={handleBlur(name)}
            required={required}
            error={error}
          />
        );

      default:
        return (
          <InputField
            key={name}
            {...passThrough}
            type={type}
            name={name}
            value={value ?? ''}
            onChange={handleChange(name)}
            onBlur={handleBlur(name)}
            required={required}
            error={error}
          />
        );
    }
  };

  const hasErrorSummary = errorSummary && submitAttempted && Object.values(errors).some(Boolean);

  return (
    <form
      className={cx('space-y-5', stateClassName, className)}
      style={style}
      onSubmit={handleSubmit}
      onReset={handleReset}
      noValidate
      {...restProps}
    >
      {children ? (
        children(formApi)
      ) : (
        <>
          {fields.map(renderField)}

          {hasErrorSummary && (
            <p {...part('errorSummary', 'text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-2')} role="alert">
              {errorSummary}
            </p>
          )}

          <div {...part('actions', 'flex gap-3')}>
            <Button type="submit" variant="primary" loading={isSubmitting} {...submitButtonProps}>
              {submitLabel}
            </Button>
            {showReset && (
              <Button type="reset" variant="ghost" {...resetButtonProps}>
                {resetLabel}
              </Button>
            )}
          </div>
        </>
      )}
    </form>
  );
};

export default Form;
