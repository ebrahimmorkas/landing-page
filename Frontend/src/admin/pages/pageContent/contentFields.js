// What the vendor fills in per layout component. The edit form is built from
// these definitions, so a new component only needs an entry here. Same rules
// as Backend/middlewares/validations/pageContentValidations.js (keep in sync).
//
// Which fields a section asks for, and which are required, comes from its
// design (node.fields / node.requiredFields from the API): a field whose
// part the platform owner left out of the design is not asked for.
//
// Field types:
//   text     - one line          { max }
//   textarea - several lines     { max }
//   image    - one image upload (module pageContentImage), or none
//   link     - one optional button { label, href, newTab }
//   links    - a list of buttons   { max }

export const LINK_LABEL_MAX = 40;
export const LINK_HREF_MAX = 500;

export const CONTENT_FIELDS = Object.freeze({
  Hero: Object.freeze([
    { name: 'heading', type: 'text', label: 'Heading', max: 120, placeholder: 'e.g. Beautiful interiors, made simple' },
    { name: 'subheading', type: 'textarea', label: 'Subheading', max: 300 },
    { name: 'image', type: 'image', label: 'Image', helperText: 'Optional. Shown behind the text or next to it, depending on your website design.' },
    { name: 'buttons', type: 'links', label: 'Buttons', max: 2 },
  ]),
  Card: Object.freeze([
    { name: 'title', type: 'text', label: 'Title', max: 80 },
    { name: 'description', type: 'textarea', label: 'Description', max: 400 },
    { name: 'image', type: 'image', label: 'Image' },
    { name: 'button', type: 'link', label: 'Button' },
  ]),
  Sidebar: Object.freeze([
    { name: 'text', type: 'textarea', label: 'Text', max: 500 },
  ]),
});

export const COMPONENT_DESCRIPTIONS = Object.freeze({
  Hero: 'A large block on your theme colour with a heading, text, buttons and an image.',
  Card: 'A box with an image, title, description and a button.',
  Sidebar: 'A side panel with your logo, company name, this text and the menu links.',
});

/** The empty value of a field type. */
export const emptyValue = (type) => {
  if (type === 'links') return [];
  if (type === 'image' || type === 'link') return null;
  return '';
};
