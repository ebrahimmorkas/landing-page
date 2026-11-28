import React, { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { splitStyleProps, cx } from '../shared/styleProps';

/**
 * A highly reusable Dropdown Component
 *
 * @param {Object} props - Component properties
 * @param {Array} props.options - Array of options [{value: string, label: string, disabled?: boolean}]
 * @param {string} props.value - Selected value (for controlled component)
 * @param {string} props.defaultValue - Default selected value (for uncontrolled component)
 * @param {Function} props.onChange - Change handler function (value, option) => void
 * @param {string} props.placeholder - Placeholder text when no option selected
 * @param {boolean} props.disabled - Enable/disable the dropdown
 * @param {boolean} props.required - Whether field is required
 * @param {string} props.label - Label text for the dropdown
 * @param {string} props.name - Input name attribute
 * @param {string} props.id - Input id attribute
 * @param {string} props.size - Dropdown size (sm, md, lg)
 * @param {string} props.variant - Style variant (default, bordered, filled)
 * @param {boolean} props.searchable - Enable search/filter functionality
 * @param {boolean} props.clearable - Show clear button when value selected
 * @param {string} props.className - Additional CSS classes for container
 * @param {string} props.dropdownClassName - Additional CSS classes for dropdown menu
 * @param {string} props.error - Error message to display
 * @param {string} props.helperText - Helper text to display below dropdown
 * @param {React.ReactNode} props.leftIcon - Icon to display on the left
 * @param {string} props.position - 'auto' (default) picks whichever side has room, flipping
 *   upward when there isn't enough space below; 'top'/'bottom' force that side unconditionally.
 * @param {number} props.maxHeight - Maximum height of dropdown menu
 * @param {boolean} props.multiple - Enable multiple selection
 * @param {Function} props.renderOption - Custom option render function
 * @param {Function} props.onSearchChange - (text) => void on every search-text change, for server-side
 *   search: the caller swaps in matching `options` (local filtering still applies on top).
 * @param {string} props.searchPlaceholder - Placeholder of the search box (searchable only)
 * @param {string} props.noOptionsText - Text shown when no option matches
 *
 * Each option may also carry its own `className` and `style`.
 *
 * Style props (see shared/styleProps.js): width/minWidth/maxWidth/margin size the
 * whole field; height, bgColor, textColor, borderColor, borderRadius, fontSize,
 * padding, focusColor, ... style the trigger box.
 * Parts for `styles` / `classNames`: wrapper, label, requiredMark, trigger, value,
 * placeholder, chip, icon, clearButton, menu, search, searchInput, option,
 * optionSelected, optionHighlighted, optionDisabled, checkIcon, noOptions,
 * helperText, error.
 */
const Dropdown = ({
  options = [],
  value,
  defaultValue = '',
  onChange,
  placeholder = 'Select an option',
  disabled = false,
  required = false,
  label = '',
  name = '',
  id = '',
  size = 'md',
  variant = 'default',
  searchable = false,
  clearable = false,
  className = '',
  dropdownClassName = '',
  error = '',
  helperText = '',
  leftIcon = null,
  position = 'auto',
  maxHeight = 300,
  multiple = false,
  renderOption = null,
  onSearchChange = null,
  searchPlaceholder = 'Search...',
  noOptionsText = 'No options found',
  ...props
}) => {
  const { outerStyle, innerStyle, stateClassName, part, rest: restProps } = splitStyleProps(props);
  // State management
  const [isOpen, setIsOpen] = useState(false);
  const [internalValue, setInternalValue] = useState(multiple ? [] : defaultValue);
  const [searchTerm, setSearchTerm] = useState('');
  // Every search-text change (typing, and the reset on close/select) also
  // reaches onSearchChange, so a caller can search server-side and keep the
  // options in step with what's typed.
  const onSearchChangeRef = useRef(onSearchChange);
  useEffect(() => {
    onSearchChangeRef.current = onSearchChange;
  }, [onSearchChange]);
  const updateSearchTerm = useCallback((nextTerm) => {
    setSearchTerm(nextTerm);
    onSearchChangeRef.current?.(nextTerm);
  }, []);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  // Menu is rendered via a portal (see note above the menu JSX below) so it
  // always escapes any ancestor's `overflow: hidden` - e.g. the Accordion
  // component's collapse-animation wrapper, which otherwise silently clips
  // any dropdown opened inside it (options render, but sit outside the
  // clipped box and never become visible). Position is measured from the
  // trigger on open/scroll/resize since a portaled element can't rely on
  // CSS `absolute` positioning against its original DOM parent anymore.
  const [menuStyle, setMenuStyle] = useState(null);

  // Refs
  const dropdownRef = useRef(null);
  const menuRef = useRef(null);
  const searchInputRef = useRef(null);

  // Determine if component is controlled
  const isControlled = value !== undefined;
  const currentValue = isControlled ? value : internalValue;

  // Filter options based on search
  const filteredOptions = searchable && searchTerm
    ? options.filter(option =>
        option.label.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : options;

  // Get selected option(s)
  const getSelectedOption = () => {
    if (multiple) {
      return options.filter(opt => currentValue.includes(opt.value));
    }
    return options.find(opt => opt.value === currentValue);
  };

  const selectedOption = getSelectedOption();

  // Close dropdown when clicking outside (the trigger OR the portaled menu)
  useEffect(() => {
    const handleClickOutside = (event) => {
      const clickedTrigger = dropdownRef.current && dropdownRef.current.contains(event.target);
      const clickedMenu = menuRef.current && menuRef.current.contains(event.target);
      if (!clickedTrigger && !clickedMenu) {
        setIsOpen(false);
        updateSearchTerm('');
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [updateSearchTerm]);

  // Measure the trigger and place the portaled menu against it. Re-runs on
  // open, and while open on scroll/resize so the menu tracks the trigger
  // instead of drifting away from it.
  const updateMenuPosition = useCallback(() => {
    if (!dropdownRef.current) return;
    const rect = dropdownRef.current.getBoundingClientRect();

    // 'top'/'bottom' are explicit, forced overrides. The default ('auto')
    // instead picks whichever side actually has room: a trigger sitting low
    // in a long form/modal (e.g. the last field before the submit buttons)
    // previously always opened downward regardless of viewport space, which
    // pushed most options past the bottom of the screen with no way to
    // reach them - the menu is position:fixed, so page scroll doesn't bring
    // them into view. Flip upward whenever below doesn't fit the menu but
    // above has more room.
    let openUpward = position === 'top';
    if (position !== 'top' && position !== 'bottom') {
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      openUpward = spaceBelow < maxHeight && spaceAbove > spaceBelow;
    }

    setMenuStyle({
      position: 'fixed',
      left: rect.left,
      width: rect.width,
      ...(openUpward ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }),
    });
  }, [position, maxHeight]);

  useLayoutEffect(() => {
    if (!isOpen) {
      setMenuStyle(null);
      return;
    }
    updateMenuPosition();

    const handleReposition = () => updateMenuPosition();
    window.addEventListener('scroll', handleReposition, true);
    window.addEventListener('resize', handleReposition);
    return () => {
      window.removeEventListener('scroll', handleReposition, true);
      window.removeEventListener('resize', handleReposition);
    };
  }, [isOpen, updateMenuPosition]);

  // Focus search input when dropdown opens
  useEffect(() => {
    if (isOpen && searchable && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isOpen, searchable]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!isOpen) return;

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setHighlightedIndex(prev =>
            prev < filteredOptions.length - 1 ? prev + 1 : prev
          );
          break;
        case 'ArrowUp':
          e.preventDefault();
          setHighlightedIndex(prev => (prev > 0 ? prev - 1 : 0));
          break;
        case 'Enter':
          e.preventDefault();
          if (highlightedIndex >= 0 && highlightedIndex < filteredOptions.length) {
            handleOptionClick(filteredOptions[highlightedIndex]);
          }
          break;
        case 'Escape':
          setIsOpen(false);
          updateSearchTerm('');
          break;
        default:
          break;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, highlightedIndex, filteredOptions]);

  /**
   * Handle option selection
   */
  const handleOptionClick = (option) => {
    if (option.disabled) return;

    let newValue;

    if (multiple) {
      // Toggle option in array
      newValue = currentValue.includes(option.value)
        ? currentValue.filter(v => v !== option.value)
        : [...currentValue, option.value];
    } else {
      newValue = option.value;
      setIsOpen(false);
    }

    // Update internal state for uncontrolled component
    if (!isControlled) {
      setInternalValue(newValue);
    }

    // Call parent onChange
    if (onChange) {
      onChange(newValue, option);
    }

    updateSearchTerm('');
    setHighlightedIndex(-1);
  };

  /**
   * Handle clear button click
   */
  const handleClear = (e) => {
    e.stopPropagation();
    const newValue = multiple ? [] : '';

    if (!isControlled) {
      setInternalValue(newValue);
    }

    if (onChange) {
      onChange(newValue, null);
    }
  };

  /**
   * Toggle dropdown open/close
   */
  const toggleDropdown = () => {
    if (!disabled) {
      setIsOpen(!isOpen);
      if (isOpen) {
        updateSearchTerm('');
      }
    }
  };

  // Size classes
  const sizeClasses = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2 text-base',
    lg: 'px-5 py-3 text-lg',
  };

  // Variant classes
  const variantClasses = {
    default: 'bg-white border border-gray-300',
    bordered: 'bg-white border-2 border-blue-500',
    filled: 'bg-gray-100 border border-gray-300',
  };

  // Container classes
  const containerClasses = `
    ${sizeClasses[size]}
    ${variantClasses[variant]}
    ${disabled ? 'bg-gray-100 cursor-not-allowed opacity-60' : 'cursor-pointer'}
    ${error ? 'border-red-500 focus-within:ring-red-500' : 'focus-within:ring-blue-500'}
    rounded-lg focus-within:outline-none focus-within:ring-2 transition-all duration-200
    flex items-center justify-between
    ${error ? stateClassName.replace('ui-focus', '') : stateClassName}
    ${className}
  `.trim().replace(/\s+/g, ' ');
  // A custom border/focus color never hides the error state.
  const triggerPart = part(
    'trigger',
    containerClasses,
    error ? { ...innerStyle, borderColor: undefined, '--ui-focus': undefined } : innerStyle,
  );

  // Dropdown menu classes - no more `absolute`/`top-full`/`bottom-full`,
  // positioning now comes entirely from menuStyle (see updateMenuPosition)
  // since the menu is portaled out of this DOM subtree.
  const menuClasses = `
    z-[9999] bg-white border border-gray-300 rounded-lg shadow-lg
    ${dropdownClassName}
  `.trim().replace(/\s+/g, ' ');

  // Render selected value display
  const renderSelectedValue = () => {
    if (multiple && Array.isArray(currentValue) && currentValue.length > 0) {
      const selected = options.filter(opt => currentValue.includes(opt.value));
      return (
        <div {...part('value', 'flex flex-wrap gap-1')}>
          {selected.map(opt => (
            <span
              key={opt.value}
              {...part('chip', 'inline-flex items-center px-2 py-1 bg-blue-100 text-blue-800 rounded text-sm')}
            >
              {opt.label}
            </span>
          ))}
        </div>
      );
    }

    if (selectedOption) {
      return <span {...part('value', 'block truncate')}>{selectedOption.label}</span>;
    }

    return <span {...part('placeholder', 'block truncate text-gray-400')}>{placeholder}</span>;
  };

  // Icons
  const ChevronIcon = ({ isOpen }) => (
    <svg
      className={`w-5 h-5 transition-transform duration-200 ${isOpen ? 'transform rotate-180' : ''}`}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
    >
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
    </svg>
  );

  const ClearIcon = () => (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
    </svg>
  );

  const SearchIcon = () => (
    <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
    </svg>
  );

  const menu = isOpen && menuStyle && (
    <div ref={menuRef} {...part('menu', menuClasses, { ...menuStyle, maxHeight: `${maxHeight}px` })}>
      {/* Search Input */}
      {searchable && (
        <div {...part('search', 'p-2 border-b border-gray-200')}>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <SearchIcon />
            </div>
            <input
              ref={searchInputRef}
              type="text"
              value={searchTerm}
              onChange={(e) => updateSearchTerm(e.target.value)}
              placeholder={searchPlaceholder}
              {...part('searchInput', 'w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500')}
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      )}

      {/* Options List */}
      <div className="overflow-y-auto" style={{ maxHeight: searchable ? `${maxHeight - 60}px` : `${maxHeight}px` }}>
        {filteredOptions.length > 0 ? (
          filteredOptions.map((option, index) => {
            const isSelected = multiple
              ? currentValue.includes(option.value)
              : currentValue === option.value;
            const isHighlighted = index === highlightedIndex;
            // Later states override earlier ones: base -> selected -> highlighted -> disabled -> the option's own style
            const optionParts = [
              part('option'),
              isSelected && part('optionSelected'),
              isHighlighted && part('optionHighlighted'),
              option.disabled && part('optionDisabled'),
            ].filter(Boolean);

            return (
              <div
                key={option.value}
                onClick={() => handleOptionClick(option)}
                className={cx(
                  'px-4 py-2 cursor-pointer transition-colors',
                  isSelected ? 'bg-blue-50 text-blue-700' : 'text-gray-900',
                  isHighlighted ? 'bg-gray-100' : 'hover:bg-gray-50',
                  option.disabled && 'opacity-50 cursor-not-allowed',
                  ...optionParts.map(p => p.className),
                  option.className,
                )}
                style={Object.assign({}, ...optionParts.map(p => p.style), option.style)}
                role="option"
                aria-selected={isSelected}
              >
                <div className="flex items-center justify-between">
                  {renderOption ? renderOption(option, isSelected) : (
                    <>
                      <span>{option.label}</span>
                      {isSelected && multiple && (
                        <svg {...part('checkIcon', 'w-5 h-5 text-blue-600')} fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                        </svg>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <div {...part('noOptions', 'px-4 py-8 text-center text-gray-500')}>
            {noOptionsText}
          </div>
        )}
      </div>
    </div>
  );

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

      {/* Dropdown Container */}
      <div className="relative" ref={dropdownRef}>
        {/* Selected Value Display */}
        <div
          onClick={toggleDropdown}
          className={triggerPart.className}
          style={triggerPart.style}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-invalid={error ? 'true' : 'false'}
          {...restProps}
        >
          <div className="flex items-center flex-1 min-w-0">
            {leftIcon && <span {...part('icon', 'mr-2 flex-shrink-0')}>{leftIcon}</span>}
            <div className="flex-1 min-w-0">
              {renderSelectedValue()}
            </div>
          </div>

          <div className="flex items-center gap-2 ml-2">
            {clearable && (multiple ? currentValue.length > 0 : currentValue) && !disabled && (
              <button
                type="button"
                onClick={handleClear}
                {...part('clearButton', 'text-gray-400 hover:text-gray-600 transition-colors')}
              >
                <ClearIcon />
              </button>
            )}
            <ChevronIcon isOpen={isOpen} />
          </div>
        </div>

        {/* Dropdown Menu - portaled to <body> so it always escapes any
            ancestor's overflow:hidden (e.g. Accordion's collapse wrapper) */}
        {menu && createPortal(menu, document.body)}
      </div>

      {/* Helper Text or Error Message */}
      {(error || helperText) && (
        <p {...(error ? part('error', 'mt-1 text-sm text-red-600') : part('helperText', 'mt-1 text-sm text-gray-500'))}>
          {error || helperText}
        </p>
      )}
    </div>
  );
};

export default Dropdown;
