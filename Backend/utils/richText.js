const sanitizeHtml = require('sanitize-html');

// Rich text written in the admin panel's HTML editor
// (Frontend/src/components/common/HtmlEditor) and shown on the public
// website. Only the tags the editor can produce survive; scripts, styles,
// event handlers and javascript:/data: links are removed.
const RICH_TEXT_OPTIONS = Object.freeze({
    allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'h1', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'a', 'table', 'thead', 'tbody', 'tr', 'th', 'td'],
    // Only href is kept; every link gets rel="nofollow noopener" so vendor
    // content can't pass search ranking on or reach this page's window.
    allowedAttributes: { a: ['href', 'rel'] },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowProtocolRelative: false,
    // Removed with their content, not just their tags.
    nonTextTags: ['script', 'style', 'textarea', 'option', 'noscript', 'iframe', 'object', 'embed'],
    transformTags: {
        b: 'strong',
        i: 'em',
        a: sanitizeHtml.simpleTransform('a', { rel: 'nofollow noopener' })
    }
});

// sanitize-html re-encodes only these entities in text, so decoding them
// gives back exactly what the visitor reads.
const ENTITIES = Object.freeze({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' });
const ENTITY_PATTERN = /&(amp|lt|gt|quot|#39|nbsp);/g;

// One "character" = one grapheme: what the reader sees as a single symbol,
// so 😀, 👍🏽 and 👨‍👩‍👧 each count as 1 (the frontend counts the same way).
const graphemeSegmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

const sanitizeRichText = (html) => {
    try {
        if (html === null || html === undefined) return '';
        return sanitizeHtml(String(html), RICH_TEXT_OPTIONS).trim();
    } catch (error) {
        throw error;
    }
};

// The visible text of (already sanitized) HTML: tags removed, entities decoded.
const getVisibleText = (html) => {
    try {
        const textOnly = sanitizeHtml(String(html || ''), { allowedTags: [], allowedAttributes: {} });
        return textOnly.replace(ENTITY_PATTERN, (entity) => ENTITIES[entity]);
    } catch (error) {
        throw error;
    }
};

const countCharacters = (text) => {
    try {
        let count = 0;
        const segments = graphemeSegmenter.segment(String(text || ''))[Symbol.iterator]();
        while (!segments.next().done) count += 1;
        return count;
    } catch (error) {
        throw error;
    }
};

// Characters a visitor sees in rich text (tags excluded, whitespace trimmed).
const countVisibleCharacters = (html) => {
    try {
        return countCharacters(getVisibleText(html).trim());
    } catch (error) {
        throw error;
    }
};

module.exports = {
    sanitizeRichText,
    getVisibleText,
    countCharacters,
    countVisibleCharacters
};
