import React, { useState } from 'react';
import DatePicker from '../DatePicker';
import InputField from '../InputField';
import { cx } from '../shared/styleProps';
import {
  APP_TIME_ZONE,
  APP_TIME_ZONE_LABEL,
  fromZonedStrings,
  toZonedDateString,
  toZonedTimeString,
} from '../../../utils/dateTime';

const pad = (n) => String(n).padStart(2, '0');
const localDateString = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/**
 * Date + time field (DatePicker + a time input) for an exact moment, shown
 * and edited in a fixed time zone (default IST) whatever the browser's zone.
 * `value` / `onChange` use real instants (Date), so what goes to the backend
 * is unambiguous: send value.toISOString().
 *
 * @param {Object} props - Component properties
 * @param {Date|string|null} props.value - The instant (Date or ISO string), or null (controlled)
 * @param {Function} props.onChange - (date: Date|null) => void. Called once both a date and a time are set,
 *   and with null when the date is cleared.
 * @param {string} props.timeZone - IANA zone the date/time are shown in (default Asia/Kolkata)
 * @param {string} props.zoneLabel - Short zone name shown next to the label (default IST; '' hides it)
 * @param {string} props.defaultTime - Time ('HH:mm') used when a date is picked before a time (default 00:00)
 * @param {string} props.label - Label text
 * @param {string} props.name - Field name (the inputs get `${name}-date` / `${name}-time` ids)
 * @param {boolean} props.required - Whether the field is required
 * @param {boolean} props.clearable - Allow clearing the date (= no value)
 * @param {boolean} props.disabled - Disable both inputs
 * @param {string} props.error - Error message to display
 * @param {string} props.helperText - Helper text below the field
 * @param {Date} props.minDate - Earliest selectable day (in the browser's calendar)
 * @param {string} props.className - Additional CSS classes for the wrapper
 */
const DateTimePicker = ({
  value = null,
  onChange,
  timeZone = APP_TIME_ZONE,
  zoneLabel = APP_TIME_ZONE_LABEL,
  defaultTime = '00:00',
  label = '',
  name = 'dateTime',
  required = false,
  clearable = true,
  disabled = false,
  error = '',
  helperText = '',
  minDate,
  className = '',
}) => {
  // Kept only while the field is incomplete (e.g. time typed, no date yet).
  const [draft, setDraft] = useState({ date: '', time: '' });
  const dateString = value ? toZonedDateString(value, timeZone) : draft.date;
  const timeString = value ? toZonedTimeString(value, timeZone) : draft.time;

  const emit = (nextDate, nextTime) => {
    if (!nextDate) {
      setDraft({ date: '', time: nextTime });
      onChange?.(null);
      return;
    }
    const instant = fromZonedStrings(nextDate, nextTime || defaultTime, timeZone);
    if (instant) {
      setDraft({ date: '', time: '' });
      onChange?.(instant);
    } else {
      setDraft({ date: nextDate, time: nextTime });
    }
  };

  return (
    <div className={cx('w-full', className)}>
      {label && (
        <label htmlFor={`${name}-date`} className="block text-sm font-medium text-gray-700 mb-1">
          {label}
          {required && <span className="text-red-500 ml-1">*</span>}
          {zoneLabel && <span className="ml-1 text-xs font-normal text-gray-500">({zoneLabel})</span>}
        </label>
      )}
      <div className="flex gap-2">
        <div className="flex-1 min-w-0">
          <DatePicker
            id={`${name}-date`}
            name={`${name}-date`}
            value={dateString || null}
            onChange={(date) => emit(date ? localDateString(date) : '', timeString)}
            clearable={clearable}
            disabled={disabled}
            minDate={minDate}
          />
        </div>
        <div className="w-32 shrink-0">
          <InputField
            id={`${name}-time`}
            name={`${name}-time`}
            type="time"
            value={timeString}
            onChange={(e) => emit(dateString, e.target.value)}
            disabled={disabled}
            showError={false}
            aria-label={`${label || 'Time'}${zoneLabel ? ` (${zoneLabel})` : ''}`}
          />
        </div>
      </div>
      {error && (
        <p className="mt-1 text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
      {!error && helperText && <p className="mt-1 text-xs text-gray-500">{helperText}</p>}
    </div>
  );
};

export default DateTimePicker;
