import { formatDateTime } from '../../utils/dateTime';
import { describePrecedenceShift, isInFuture } from './orderedListUtils';

// ---- Confirmations (options for useConfirm) ---------------------------------
// noun = [singular, plural], lower case, e.g. ['banner', 'banners'].

export const hideLastConfirm = ([singular]) => ({
  title: `Hide the last visible ${singular}?`,
  message: `After hiding this one, no ${singular} will be shown on your website.`,
  confirmLabel: 'Hide it',
  variant: 'warning',
});

export const makeDefaultConfirm = (row, currentDefault, [singular]) => {
  const scheduled = isInFuture(row.startDate);
  return {
    title: 'Make this the default?',
    variant: scheduled ? 'warning' : 'primary',
    message: (
      <>
        {scheduled && (
          <p className="mb-2">
            “{row.title}” starts on <strong>{formatDateTime(row.startDate)}</strong>. Until then visitors will see no default {singular}.
          </p>
        )}
        <p>
          “{row.title}” will keep showing after its end date.
          {currentDefault ? ` “${currentDefault.title}” will no longer be the default.` : ''}
        </p>
      </>
    ),
    confirmLabel: 'Make default',
  };
};

/** isLastVisible - it is the only visible one; isOnly - it is the only one at all. */
export const deleteConfirm = (row, { isOnly, isLastVisible }, [singular, plural]) => ({
  title: `Delete this ${singular}?`,
  variant: 'danger',
  message: (
    <>
      <p>“{row.title}” will be deleted.</p>
      {isOnly ? (
        <p className="mt-2">This is your only {singular}, so your website will show no {plural}.</p>
      ) : (
        isLastVisible && <p className="mt-2">It is the last visible one, so no {singular} will be shown on your website.</p>
      )}
      <p className="mt-2 text-gray-500">The {plural} after it move up one place.</p>
    </>
  ),
  confirmLabel: 'Delete',
});

/**
 * The questions asked before an ordered-list form is saved. Returns false
 * when the user cancels. Sets payload.precedence to the clamped value.
 *   1. the precedence is taken -> the others shift (previewPrecedence = the module api's preview call)
 *   2. a record with a future start becomes the default -> no default is shown until then
 * noun = [Singular, Plural, lower-case singular], e.g. ['Banner', 'Banners', 'banner'].
 */
export const confirmScheduleChanges = async ({ confirm, previewPrecedence, payload, becomesDefault, startDate, currentDefault, noun }) => {
  const [singular, plural, lower] = noun;
  if (payload.precedence !== undefined) {
    const preview = await previewPrecedence(payload.precedence);
    payload.precedence = preview.precedence;
    if (preview.isTaken) {
      const ok = await confirm({
        title: 'Change the order?',
        message: describePrecedenceShift(preview, [singular, plural]),
        confirmLabel: 'Yes, shift them',
      });
      if (!ok) return false;
    }
  }

  if (becomesDefault && isInFuture(startDate)) {
    const ok = await confirm({
      title: `Make a scheduled ${lower} the default?`,
      variant: 'warning',
      message: (
        <>
          <p>
            This {lower} starts on <strong>{formatDateTime(startDate)}</strong>. Until then it is not shown, so visitors will
            see no default {lower}.
          </p>
          {currentDefault && (
            <p className="mt-2">“{currentDefault.title}” will no longer be the default (it then stops showing after its own end date).</p>
          )}
        </>
      ),
      confirmLabel: 'Make it the default',
    });
    if (!ok) return false;
  }
  return true;
};
