/**
 * Puts `text` in place of the current selection of an <input> / <textarea>
 * and returns the new value plus where the cursor should go. Use it from an
 * EmojiPicker's onSelect to insert at the cursor of any field:
 *   const { value, cursor } = insertAtCursor(inputEl, emoji, currentValue);
 * Without an element (or a focused selection) the text is appended.
 */
export const insertAtCursor = (element, text, currentValue = '') => {
  const value = String(currentValue ?? '');
  const hasSelection = element && typeof element.selectionStart === 'number';
  const start = hasSelection ? element.selectionStart : value.length;
  const end = hasSelection ? element.selectionEnd : value.length;
  return { value: `${value.slice(0, start)}${text}${value.slice(end)}`, cursor: start + text.length };
};

/** Moves the caret of an input/textarea after React has re-rendered the new value. */
export const placeCursor = (element, cursor) => {
  if (!element) return;
  requestAnimationFrame(() => {
    element.focus();
    element.setSelectionRange?.(cursor, cursor);
  });
};
