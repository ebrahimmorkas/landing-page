/**
 * Date & time in a fixed time zone, whatever the browser's own zone is.
 * Dates travel to/from the backend as UTC ISO strings; the admin panel
 * shows and edits them in APP_TIME_ZONE (IST).
 */

export const APP_TIME_ZONE = 'Asia/Kolkata';
export const APP_TIME_ZONE_LABEL = 'IST';

const partsFormatterCache = new Map();
const getPartsFormatter = (timeZone) => {
  if (!partsFormatterCache.has(timeZone)) {
    partsFormatterCache.set(
      timeZone,
      new Intl.DateTimeFormat('en-US', {
        timeZone,
        hourCycle: 'h23',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    );
  }
  return partsFormatterCache.get(timeZone);
};

const toDate = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

/** { year, month (1-12), day, hour, minute } of an instant, as seen in `timeZone`. */
export const getZonedParts = (value, timeZone = APP_TIME_ZONE) => {
  const date = toDate(value);
  if (!date) return null;
  const parts = Object.fromEntries(
    getPartsFormatter(timeZone)
      .formatToParts(date)
      .filter((p) => p.type !== 'literal')
      .map((p) => [p.type, Number(p.value)]),
  );
  return { year: parts.year, month: parts.month, day: parts.day, hour: parts.hour, minute: parts.minute, second: parts.second };
};

/** The instant (Date) that shows as the given wall-clock time in `timeZone`. */
export const zonedPartsToDate = ({ year, month, day, hour = 0, minute = 0 }, timeZone = APP_TIME_ZONE) => {
  // Guess as if the wall time were UTC, then correct by the zone's offset at
  // that moment (twice, so a DST change in between is handled too).
  const wallAsUtc = Date.UTC(year, month - 1, day, hour, minute);
  let instant = wallAsUtc;
  for (let i = 0; i < 2; i += 1) {
    const seen = getZonedParts(new Date(instant), timeZone);
    const seenAsUtc = Date.UTC(seen.year, seen.month - 1, seen.day, seen.hour, seen.minute);
    instant += wallAsUtc - seenAsUtc;
  }
  return new Date(instant);
};

const pad = (n) => String(n).padStart(2, '0');

/** 'YYYY-MM-DD' of an instant in `timeZone` ('' for none). */
export const toZonedDateString = (value, timeZone = APP_TIME_ZONE) => {
  const p = getZonedParts(value, timeZone);
  return p ? `${p.year}-${pad(p.month)}-${pad(p.day)}` : '';
};

/** 'HH:mm' of an instant in `timeZone` ('' for none). */
export const toZonedTimeString = (value, timeZone = APP_TIME_ZONE) => {
  const p = getZonedParts(value, timeZone);
  return p ? `${pad(p.hour)}:${pad(p.minute)}` : '';
};

/** 'YYYY-MM-DD' + 'HH:mm' (wall time in `timeZone`) -> Date, or null when incomplete/invalid. */
export const fromZonedStrings = (dateString, timeString, timeZone = APP_TIME_ZONE) => {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString || '');
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(timeString || '');
  if (!dateMatch || !timeMatch) return null;
  const [, year, month, day] = dateMatch.map(Number);
  const [, hour, minute] = timeMatch.map(Number);
  if (hour > 23 || minute > 59) return null;
  return zonedPartsToDate({ year, month, day, hour, minute }, timeZone);
};

/** e.g. "26 Nov 2026, 10:30 am IST" ('' for none). */
export const formatDateTime = (value, { timeZone = APP_TIME_ZONE, zoneLabel = APP_TIME_ZONE_LABEL } = {}) => {
  const date = toDate(value);
  if (!date) return '';
  const text = new Intl.DateTimeFormat('en-IN', {
    timeZone,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
  return zoneLabel ? `${text} ${zoneLabel}` : text;
};
