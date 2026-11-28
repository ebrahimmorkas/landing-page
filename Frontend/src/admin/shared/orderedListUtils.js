import { STATUS } from '../constants';
import { formatDateTime } from '../../utils/dateTime';

// Shared by the admin modules whose records have a display order
// (precedence), a schedule (start / end date) and one default record -
// Announcements and Banners. Same rules as the backend services.

export const STATUS_FILTERS = [
  { value: '', label: 'All' },
  { value: STATUS.ACTIVE, label: 'Visible' },
  { value: STATUS.INACTIVE, label: 'Hidden' },
];

/** Usage colour: blue, yellow from 80%, red when full. */
export const usageColor = (used, allowed) => {
  if (allowed <= 0 || used >= allowed) return 'red';
  return used / allowed >= 0.8 ? 'yellow' : 'blue';
};

/** True when the date is set and still ahead. */
export const isInFuture = (value, now = new Date()) => !!value && new Date(value) > now;

/**
 * What a visitor sees for this record right now: hidden, scheduled, expired
 * or live. The default ignores its end date but waits for its start date.
 * `blockedLabel` - shown instead when the record is blocked by the plan
 * (e.g. a video banner while videos are not included).
 */
export const getDisplayState = (item, { isBlocked = false, blockedLabel = 'Not in your plan', now = new Date() } = {}) => {
  if (isBlocked) return { label: blockedLabel, variant: 'gray' };
  if (item.status === STATUS.INACTIVE) return { label: 'Hidden', variant: 'gray' };
  if (isInFuture(item.startDate, now)) return { label: 'Scheduled', variant: 'blue' };
  if (item.endDate && new Date(item.endDate) <= now) {
    return item.isDefault
      ? { label: 'Live · past end date', variant: 'green', hint: 'The default keeps showing after its end date.' }
      : { label: 'Expired', variant: 'red' };
  }
  return { label: 'Live', variant: 'green' };
};

/**
 * Text of the "existing ones will shift" confirmation, from the backend's
 * precedence preview { precedence, currentPrecedence, shiftCount }.
 * `noun` - what is being ordered, singular / plural (e.g. ['Banner', 'Banners']).
 */
export const describePrecedenceShift = ({ precedence, currentPrecedence, shiftCount }, [singular, plural]) => {
  if (currentPrecedence === null || currentPrecedence === undefined) {
    const others = shiftCount - 1;
    return `${singular} #${precedence} already exists. It will move to #${precedence + 1}${
      others > 0 ? `, and the ${others === 1 ? 'one' : others} after it will each move down one place` : ''
    }.`;
  }
  if (precedence < currentPrecedence) {
    return `${plural} #${precedence} to #${currentPrecedence - 1} will each move down one place to make room.`;
  }
  return `${plural} #${currentPrecedence + 1} to #${precedence} will each move up one place.`;
};

/** True for errors the user should see as a toast (500 / 403 already opened a full-page screen). */
export const isToastableError = (err) => !(err?.name === 'AbortError' || err?.statusCode >= 500 || err?.statusCode === 403);

/** The schedule columns: Starts / Ends (IST). */
export const scheduleColumns = [
  { key: 'startDate', label: 'Starts', render: (row) => (row.startDate ? formatDateTime(row.startDate) : 'Immediately') },
  { key: 'endDate', label: 'Ends', render: (row) => (row.endDate ? formatDateTime(row.endDate) : 'Never') },
];
