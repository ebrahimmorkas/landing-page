// Form logic shared by the ordered-list forms (Announcements, Banners): the
// schedule (start / end in IST), the precedence and the default switch.

/** Same moment (or both empty). */
export const sameInstant = (a, b) => (a ? new Date(a).getTime() : null) === (b ? new Date(b).getTime() : null);

const toDateOrNull = (value) => (value ? new Date(value) : null);

/** Initial values of the shared fields, from the record being edited (null = new). */
export const scheduleInitialValues = (item) => ({
  startDate: toDateOrNull(item?.startDate),
  endDate: toDateOrNull(item?.endDate),
  precedence: item?.precedence ? String(item.precedence) : '',
  isDefault: !!item?.isDefault,
});

/** Highest precedence the form may send: the last place (a new record may go one past it). */
export const getMaxPrecedence = (usedCount, isEdit) => Math.max(1, isEdit ? usedCount : usedCount + 1);

/** Form validation rules for the shared fields. */
export const scheduleValidationSchema = ({ isEdit, initialEndDate, maxPrecedence }) => ({
  endDate: {
    validations: [
      // An unchanged end date of an existing record may already be past.
      (value) => !value || (isEdit && sameInstant(value, initialEndDate)) || value > new Date() || 'End date must be in the future',
    ],
  },
  precedence: {
    validations: [
      (value) => {
        if (value === '' || value === null || value === undefined) return true;
        const number = Number(value);
        if (!Number.isInteger(number) || number < 1) return 'Enter a whole number, 1 or more';
        return number <= maxPrecedence || `Enter a number from 1 to ${maxPrecedence}`;
      },
    ],
  },
});

/** '' or an error for end <= start (checked on submit, it depends on two fields). */
export const checkDateOrder = (values) =>
  values.startDate && values.endDate && values.endDate <= values.startDate ? 'End date must be after the start date' : '';

/**
 * The shared fields to send. New record: all of them. Edit: only what changed.
 * forceDefault - the record becomes the default whatever the switch says
 * (the first one / no default yet).
 */
export const buildSchedulePayload = (values, initialValues, { isEdit, forceDefault = false }) => {
  const full = {
    startDate: values.startDate ? values.startDate.toISOString() : null,
    endDate: values.endDate ? values.endDate.toISOString() : null,
    isDefault: forceDefault ? true : values.isDefault,
    ...(values.precedence !== '' ? { precedence: Number(values.precedence) } : {}),
  };
  if (!isEdit) return full;

  const changed = {};
  if (!sameInstant(values.startDate, initialValues.startDate)) changed.startDate = full.startDate;
  if (!sameInstant(values.endDate, initialValues.endDate)) changed.endDate = full.endDate;
  if (values.isDefault && !initialValues.isDefault) changed.isDefault = true;
  if (full.precedence !== undefined && String(full.precedence) !== initialValues.precedence) changed.precedence = full.precedence;
  return changed;
};

/** Help text under the default switch. */
export const defaultSwitchHelp = ({ forceDefault, isCurrentDefault, noun }) => {
  if (forceDefault) return `There is no default ${noun} yet, so this one becomes the default.`;
  if (isCurrentDefault) return `This is the default. To change it, make another ${noun} the default.`;
  return `The default keeps showing after its end date. Only one ${noun} can be the default.`;
};
