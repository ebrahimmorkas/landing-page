import React, { useEffect, useRef, useState } from 'react';
import { splitStyleProps, cx } from '../shared/styleProps';

const defaultFilter = (option, query) => option.label.toLowerCase().includes(query.toLowerCase());

const normalizeOptions = (options) =>
  options.map((opt) => (typeof opt === 'string' ? { value: opt, label: opt } : opt));

/**
 * A highly reusable Autocomplete / Combobox Component
 * Unlike Dropdown (a closed select you click to open), this is a free-text input
 * that filters and reveals suggestions as you type — the user isn't forced to pick one.
 *
 * @param {Object} props - Component properties
 * @param {Array} props.options - Suggestions: array of strings, or [{ value, label }]
 * @param {string} props.value - Controlled input text
 * @param {string} props.defaultValue - Default input text (uncontrolled)
 * @param {Function} props.onChange - (text) => void, called as the input text changes
 * @param {Function} props.onSelect - (option) => void, called when a suggestion is picked
 * @param {string} props.placeholder - Input placeholder
 * @param {string} props.label - Label text above the input
 * @param {Function} props.filterFn - (option, query) => boolean, defaults to case-insensitive label match
 * @param {number} props.minChars - Minimum characters typed before suggestions appear
 * @param {string} props.noOptionsText - Text shown when nothing matches
 * @param {boolean} props.loading - Show a loading row instead of the option list (for async sources)
 * @param {boolean} props.disabled - Disable the input
 * @param {boolean} props.required - Whether the field is required
 * @param {string} props.error - Error message to display
 * @param {string} props.helperText - Helper text to display below the input
 * @param {string} props.name - Input name attribute
 * @param {string} props.id - Input id attribute
 * @param {string} props.className - Additional CSS classes for the outer wrapper
 * @param {string} props.loadingText - Text of the loading row
 * @param {number} props.maxHeight - Max height of the suggestions list in px
 *
 * Each option may also carry its own `className` and `style`.
 *
 * Style props (see shared/styleProps.js): width/minWidth/maxWidth/margin size the
 * whole field; height, bgColor, textColor, borderColor, borderRadius, fontSize,
 * padding, focusColor, placeholderColor, ... style the input.
 * Parts for `styles` / `classNames`: wrapper, label, requiredMark, input, menu,
 * option, optionHighlighted, loading, noOptions, helperText, error.
 */
const Autocomplete = ({
  options = [],
  value,
  defaultValue = '',
  onChange,
  onSelect,
  placeholder = '',
  label = '',
  filterFn = defaultFilter,
  minChars = 0,
  noOptionsText = 'No options found',
  loading = false,
  disabled = false,
  required = false,
  error = '',
  helperText = '',
  name = '',
  id = '',
  className = '',
  loadingText = 'Loading...',
  maxHeight = 256,
  ...props
}) => {
  const { outerStyle, innerStyle, stateClassName, part, rest: restProps } = splitStyleProps(props);
  const [internalValue, setInternalValue] = useState(defaultValue);
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef(null);

  const isControlled = value !== undefined;
  const currentValue = isControlled ? value : internalValue;

  const normalizedOptions = normalizeOptions(options);
  const currentText = currentValue === null || currentValue === undefined ? '' : String(currentValue);
  const filteredOptions =
    currentText.length >= minChars
      ? normalizedOptions.filter((opt) => filterFn(opt, currentText))
      : [];

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const commit = (text) => {
    if (!isControlled) setInternalValue(text);
    onChange?.(text);
  };

  const handleInputChange = (e) => {
    commit(e.target.value);
    setIsOpen(true);
    setHighlightedIndex(-1);
  };

  const handleSelect = (option) => {
    commit(option.label);
    onSelect?.(option);
    setIsOpen(false);
    setHighlightedIndex(-1);
  };

  const handleKeyDown = (e) => {
    if (!isOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setIsOpen(true);
      return;
    }
    if (!isOpen) return;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setHighlightedIndex((prev) => (prev < filteredOptions.length - 1 ? prev + 1 : prev));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : 0));
        break;
      case 'Enter':
        if (highlightedIndex >= 0 && filteredOptions[highlightedIndex]) {
          e.preventDefault();
          handleSelect(filteredOptions[highlightedIndex]);
        }
        break;
      case 'Escape':
        setIsOpen(false);
        setHighlightedIndex(-1);
        break;
      default:
        break;
    }
  };

  const showMenu = isOpen && currentText.length >= minChars;

  return (
    <div {...part('wrapper', cx('w-full', className), outerStyle)} ref={containerRef}>
      {label && (
        <label htmlFor={id || name} {...part('label', 'block text-sm font-medium text-gray-700 mb-1')}>
          {label}
          {required && <span {...part('requiredMark', 'text-red-500 ml-1')}>*</span>}
        </label>
      )}

      <div className="relative">
        <input
          type="text"
          id={id || name}
          name={name}
          role="combobox"
          aria-expanded={showMenu}
          aria-autocomplete="list"
          aria-controls={`${id || name}-listbox`}
          autoComplete="off"
          value={currentValue}
          onChange={handleInputChange}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          {...part(
            'input',
            cx(
              'w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 transition-all duration-200',
              error ? 'border-red-500 focus:ring-red-500' : 'border-gray-300 focus:ring-blue-500',
              disabled ? 'bg-gray-100 cursor-not-allowed opacity-60' : 'bg-white',
              error ? stateClassName.replace('ui-focus', '') : stateClassName,
            ),
            // A custom border/focus color never hides the error state.
            error ? { ...innerStyle, borderColor: undefined, '--ui-focus': undefined } : innerStyle,
          )}
          {...restProps}
        />

        {showMenu && (
          <div
            id={`${id || name}-listbox`}
            role="listbox"
            {...part(
              'menu',
              'absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg overflow-y-auto',
              { maxHeight },
            )}
          >
            {loading ? (
              <div {...part('loading', 'px-4 py-3 text-sm text-gray-500')}>{loadingText}</div>
            ) : filteredOptions.length > 0 ? (
              filteredOptions.map((option, index) => (
                <div
                  key={option.value}
                  role="option"
                  aria-selected={index === highlightedIndex}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelect(option);
                  }}
                  onMouseEnter={() => setHighlightedIndex(index)}
                  className={cx(
                    'px-4 py-2 text-sm cursor-pointer',
                    index === highlightedIndex ? 'bg-blue-50 text-blue-700' : 'text-gray-900 hover:bg-gray-50',
                    part('option').className,
                    index === highlightedIndex && part('optionHighlighted').className,
                    option.className,
                  )}
                  style={{
                    ...part('option').style,
                    ...(index === highlightedIndex ? part('optionHighlighted').style : {}),
                    ...option.style,
                  }}
                >
                  {option.label}
                </div>
              ))
            ) : (
              <div {...part('noOptions', 'px-4 py-3 text-sm text-gray-500')}>{noOptionsText}</div>
            )}
          </div>
        )}
      </div>

      {(error || helperText) && (
        <p {...(error ? part('error', 'mt-1 text-sm text-red-600') : part('helperText', 'mt-1 text-sm text-gray-500'))}>
          {error || helperText}
        </p>
      )}
    </div>
  );
};

export default Autocomplete;
