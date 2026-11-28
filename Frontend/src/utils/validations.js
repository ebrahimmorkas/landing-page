/**
 * Common validation functions for InputField, TextArea, Form, etc.
 * Each validator returns `true` if valid, or an error message string if invalid.
 *
 * Every validator accepts any value type (string, number, array, Date, File,
 * null/undefined) without throwing. Empty values (null, undefined, blank
 * string, empty array) are treated as valid by every validator except
 * `required`, so "optional but must be an email if filled in" works by
 * default. Note that 0 and false are real values, not empty ones.
 *
 * Generators (numberRange, customRegex, minLength, ...) take an optional last
 * `message` argument to override the default error text.
 */

import { countCharacters, countVisibleCharacters } from './text';

/** True for null, undefined, a blank string, or an empty array. */
export const isEmpty = (value) =>
  value === null ||
  value === undefined ||
  (typeof value === 'string' && value.trim() === '') ||
  (Array.isArray(value) && value.length === 0);

/** Any value as a string ('' for null/undefined; a File becomes its name). */
const toText = (value) => {
  if (value === null || value === undefined) return '';
  if (typeof File !== 'undefined' && value instanceof File) return value.name;
  return String(value);
};

export const validations = {
  /**
   * Email validation
   */
  email: (value) => {
    if (isEmpty(value)) return true;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(toText(value).trim()) ? true : 'Please enter a valid email address';
  },

  /**
   * Strong password validation
   * Requires: min 8 chars, uppercase, lowercase, number, special char
   */
  strongPassword: (value) => {
    if (isEmpty(value)) return true;
    const text = toText(value);
    if (text.length < 8) {
      return 'Password must be at least 8 characters';
    }
    if (!/[a-z]/.test(text)) {
      return 'Password must contain at least one lowercase letter';
    }
    if (!/[A-Z]/.test(text)) {
      return 'Password must contain at least one uppercase letter';
    }
    if (!/\d/.test(text)) {
      return 'Password must contain at least one number';
    }
    if (!/[@$!%*?&#]/.test(text)) {
      return 'Password must contain at least one special character (@$!%*?&#)';
    }
    return true;
  },

  /**
   * Medium password validation
   * Requires: min 8 chars, uppercase, lowercase, number
   */
  mediumPassword: (value) => {
    if (isEmpty(value)) return true;
    const text = toText(value);
    if (text.length < 8) {
      return 'Password must be at least 8 characters';
    }
    if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(text)) {
      return 'Password must contain uppercase, lowercase, and number';
    }
    return true;
  },

  /**
   * Phone number validation (US format)
   */
  phoneUS: (value) => {
    if (isEmpty(value)) return true;
    const phoneRegex = /^[+]?[(]?[0-9]{3}[)]?[-\s.]?[0-9]{3}[-\s.]?[0-9]{4,6}$/;
    return phoneRegex.test(toText(value).trim()) ? true : 'Please enter a valid phone number';
  },

  /**
   * URL validation
   */
  url: (value) => {
    if (isEmpty(value)) return true;
    try {
      new URL(toText(value).trim());
      return true;
    } catch {
      return 'Please enter a valid URL (e.g., https://example.com)';
    }
  },

  /**
   * Alphanumeric only (letters and numbers)
   */
  alphanumeric: (value) => {
    if (isEmpty(value)) return true;
    return /^[a-zA-Z0-9]+$/.test(toText(value)) ? true : 'Only letters and numbers are allowed';
  },

  /**
   * Letters only (no numbers or special characters)
   */
  lettersOnly: (value) => {
    if (isEmpty(value)) return true;
    return /^[a-zA-Z\s]+$/.test(toText(value)) ? true : 'Only letters are allowed';
  },

  /**
   * Numbers only
   */
  numbersOnly: (value) => {
    if (isEmpty(value)) return true;
    return /^[0-9]+$/.test(toText(value)) ? true : 'Only numbers are allowed';
  },

  /**
   * No spaces allowed
   */
  noSpaces: (value) => {
    if (isEmpty(value)) return true;
    return !/\s/.test(toText(value)) ? true : 'Spaces are not allowed';
  },

  /**
   * Username validation (alphanumeric, underscore, hyphen)
   */
  username: (value) => {
    if (isEmpty(value)) return true;
    const text = toText(value);
    if (text.length < 3) {
      return 'Username must be at least 3 characters';
    }
    if (text.length > 20) {
      return 'Username must not exceed 20 characters';
    }
    return /^[a-zA-Z0-9_-]+$/.test(text)
      ? true
      : 'Username can only contain letters, numbers, underscores, and hyphens';
  },

  /**
   * Credit card number validation (basic Luhn algorithm)
   */
  creditCard: (value) => {
    if (isEmpty(value)) return true;

    // Remove spaces and hyphens
    const cleaned = toText(value).replace(/[\s-]/g, '');

    if (!/^\d{13,19}$/.test(cleaned)) {
      return 'Credit card number must be 13-19 digits';
    }

    // Luhn algorithm
    let sum = 0;
    let isEven = false;

    for (let i = cleaned.length - 1; i >= 0; i--) {
      let digit = parseInt(cleaned[i], 10);

      if (isEven) {
        digit *= 2;
        if (digit > 9) {
          digit -= 9;
        }
      }

      sum += digit;
      isEven = !isEven;
    }

    return sum % 10 === 0 ? true : 'Please enter a valid credit card number';
  },

  /**
   * Zip code validation (US 5 or 9 digit)
   */
  zipCode: (value) => {
    if (isEmpty(value)) return true;
    return /^\d{5}(-\d{4})?$/.test(toText(value).trim())
      ? true
      : 'Please enter a valid ZIP code (e.g., 12345 or 12345-6789)';
  },

  /**
   * Date validation (YYYY-MM-DD string, or a Date object)
   */
  dateFormat: (value) => {
    if (isEmpty(value)) return true;
    if (value instanceof Date) {
      return !Number.isNaN(value.getTime()) ? true : 'Please enter a valid date';
    }
    const text = toText(value).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
      return 'Please use YYYY-MM-DD format';
    }
    const date = new Date(`${text}T00:00:00`);
    return !Number.isNaN(date.getTime()) ? true : 'Please enter a valid date';
  },

  /**
   * Age validation (18+)
   */
  minAge18: (value) => {
    if (isEmpty(value)) return true;
    const age = Number(toText(value).trim());
    if (!Number.isFinite(age)) {
      return 'Please enter a valid age';
    }
    return age >= 18 ? true : 'You must be at least 18 years old';
  },

  /**
   * IP Address validation (IPv4)
   */
  ipAddress: (value) => {
    if (isEmpty(value)) return true;
    const ipRegex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
    return ipRegex.test(toText(value).trim()) ? true : 'Please enter a valid IP address';
  },

  /**
   * Custom min/max value validation generator
   */
  numberRange: (min, max, message) => {
    return (value) => {
      if (isEmpty(value)) return true;
      const num = Number(toText(value).trim());
      if (!Number.isFinite(num)) {
        return 'Please enter a valid number';
      }
      if (min !== undefined && min !== null && num < min) {
        return message || `Value must be at least ${min}`;
      }
      if (max !== undefined && max !== null && num > max) {
        return message || `Value must not exceed ${max}`;
      }
      return true;
    };
  },

  /**
   * Custom regex validation generator
   */
  customRegex: (regex, errorMessage = 'Invalid value') => {
    return (value) => {
      if (isEmpty(value)) return true;
      // Reset lastIndex so a /g or /y regex gives the same answer every call.
      regex.lastIndex = 0;
      return regex.test(toText(value)) ? true : errorMessage;
    };
  },

  /**
   * Minimum length generator (characters for text, items for arrays)
   */
  minLength: (min, message) => {
    return (value) => {
      if (isEmpty(value)) return true;
      const length = Array.isArray(value) ? value.length : toText(value).length;
      return length >= min ? true : message || `Minimum ${min} characters required`;
    };
  },

  /**
   * Maximum length generator (characters for text, items for arrays)
   */
  maxLength: (max, message) => {
    return (value) => {
      if (isEmpty(value)) return true;
      const length = Array.isArray(value) ? value.length : toText(value).length;
      return length <= max ? true : message || `Maximum ${max} characters allowed`;
    };
  },

  /**
   * Multi-select: at least `min` options picked
   */
  minSelected: (min, message) => {
    return (value) => {
      const count = Array.isArray(value) ? value.length : isEmpty(value) ? 0 : 1;
      if (count === 0) return true; // use `required` to force a selection
      return count >= min ? true : message || `Select at least ${min} option${min === 1 ? '' : 's'}`;
    };
  },

  /**
   * Multi-select: at most `max` options picked
   */
  maxSelected: (max, message) => {
    return (value) => {
      const count = Array.isArray(value) ? value.length : isEmpty(value) ? 0 : 1;
      return count <= max ? true : message || `Select at most ${max} option${max === 1 ? '' : 's'}`;
    };
  },

  /**
   * Match another field (useful for password confirmation)
   */
  matchField: (otherValue, fieldName = 'password') => {
    return (value) => {
      return toText(value) === toText(otherValue)
        ? true
        : `${fieldName.charAt(0).toUpperCase() + fieldName.slice(1)}s do not match`;
    };
  },

  /**
   * File extension validation (a file name string or a File object)
   */
  fileExtension: (allowedExtensions = []) => {
    return (value) => {
      if (isEmpty(value)) return true;
      const allowed = allowedExtensions.map((ext) => ext.replace(/^\./, '').toLowerCase());
      const extension = toText(value).split('.').pop().toLowerCase();
      return allowed.includes(extension)
        ? true
        : `Only ${allowedExtensions.join(', ')} files are allowed`;
    };
  },

  /**
   * At most `max` characters as the reader sees them (an emoji counts as 1).
   * Use instead of maxLength wherever emojis are allowed.
   */
  maxCharacters: (max, message) => {
    return (value) => {
      if (isEmpty(value)) return true;
      const count = countCharacters(toText(value));
      return count <= max ? true : message || `Maximum ${max} characters allowed (currently ${count})`;
    };
  },

  /**
   * Rich text (HTML): at most `max` visible characters - tags are not counted,
   * an emoji counts as 1. Same counting as the backend.
   */
  maxVisibleCharacters: (max, message) => {
    return (value) => {
      if (isEmpty(value)) return true;
      const count = countVisibleCharacters(toText(value));
      return count <= max ? true : message || `Maximum ${max} characters allowed (currently ${count})`;
    };
  },

  /**
   * Rich text (HTML) must have some visible text, not just tags/spaces.
   */
  hasVisibleText: (message = 'This field is required') => {
    return (value) => (countVisibleCharacters(toText(value)) > 0 ? true : message);
  },

  /**
   * Contains no profanity (basic example - expand as needed)
   */
  noProfanity: (value) => {
    if (isEmpty(value)) return true;
    const profanityList = ['badword1', 'badword2']; // Add your list
    const lowerValue = toText(value).toLowerCase();
    const hasProfanity = profanityList.some((word) => lowerValue.includes(word));
    return hasProfanity ? 'Please use appropriate language' : true;
  },
};

/**
 * Compose multiple validations
 * @param {...Function} validators - Validation functions to combine
 */
export const composeValidations = (...validators) => {
  return validators.filter(Boolean);
};

/**
 * Create a required validation. Works for every value type: a blank string,
 * null/undefined, an empty array (multi-select) and `false` (an unticked
 * checkbox) all count as missing; 0 is a valid value.
 */
export const required = (message = 'This field is required') => {
  return (value) => (isEmpty(value) || value === false ? message : true);
};

export default validations;
