/**
 * Character counting that matches what the reader sees - and what the
 * backend counts (Backend/utils/richText.js):
 *   - one character = one grapheme, so 😀, 👍🏽 and 👨‍👩‍👧 each count as 1
 *   - for rich text (HTML), tags are not counted, only the visible text
 */

const graphemeSegmenter =
  typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;

/** Characters in plain text (emoji = 1). */
export const countCharacters = (text) => {
  const value = text === null || text === undefined ? '' : String(text);
  if (!graphemeSegmenter) return Array.from(value).length;
  let count = 0;
  const segments = graphemeSegmenter.segment(value)[Symbol.iterator]();
  while (!segments.next().done) count += 1;
  return count;
};

/** The text a visitor sees in HTML: tags removed, entities decoded. Never runs scripts. */
export const getVisibleText = (html) => {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(String(html), 'text/html');
  doc.querySelectorAll('script, style, noscript, iframe, object, embed, textarea').forEach((el) => el.remove());
  return doc.body.textContent || '';
};

/** Characters a visitor sees in rich text (tags not counted, emoji = 1, trimmed). */
export const countVisibleCharacters = (html) => countCharacters(getVisibleText(html).trim());
