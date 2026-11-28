// What the vendor fills in per layout component. The edit form is built from
// these definitions, so a new component only needs an entry here. Same rules
// as Backend/middlewares/validations/pageContentValidations.js (keep in sync).
//
// Field types:
//   text     - one line          { max, required }
//   textarea - several lines     { max, required }
//   image    - one image upload (module pageContentImage), or none
//   link     - one optional button { label, href, newTab }
//   links    - a list of buttons   { max }

export const LINK_LABEL_MAX = 40;
export const LINK_HREF_MAX = 500;

export const CONTENT_FIELDS = Object.freeze({
  Hero: Object.freeze([
    { name: 'heading', type: 'text', label: 'Heading', required: true, max: 120, placeholder: 'e.g. Beautiful interiors, made simple' },
    { name: 'subheading', type: 'textarea', label: 'Subheading', max: 300 },
    { name: 'image', type: 'image', label: 'Background image', helperText: 'Optional. Without one, the theme colour is used.' },
    { name: 'buttons', type: 'links', label: 'Buttons', max: 2 },
  ]),
  Card: Object.freeze([
    { name: 'title', type: 'text', label: 'Title', required: true, max: 80 },
    { name: 'description', type: 'textarea', label: 'Description', max: 400 },
    { name: 'image', type: 'image', label: 'Image' },
    { name: 'button', type: 'link', label: 'Button' },
  ]),
  Sidebar: Object.freeze([
    { name: 'text', type: 'textarea', label: 'Text', required: true, max: 500, helperText: 'Shown under your logo and company name.' },
  ]),
});

export const COMPONENT_DESCRIPTIONS = Object.freeze({
  Hero: 'A large heading block with optional buttons and background image.',
  Card: 'An image with a title, description and an optional button.',
  Sidebar: 'Your logo, company name, this text and the menu links.',
});

/** The empty value of a field type. */
export const emptyValue = (type) => {
  if (type === 'links') return [];
  if (type === 'image' || type === 'link') return null;
  return '';
};
