import './stateStyles.css';

/**
 * Shared style-prop system for every reusable component.
 *
 * Any component accepts these as plain props, e.g.
 *   <Button width={200} height={48} bgColor="#0f172a" textColor="#fff" hoverBgColor="#1e293b" />
 *   <InputField width="50%" borderColor="#ccc" focusColor="#16a34a" placeholderColor="#999" />
 *
 * Numbers become px (`width={200}` -> "200px"); strings are used as-is
 * (`width="50%"`, `fontSize="1.25rem"`). Values are applied as inline styles
 * (or CSS variables for hover/focus/placeholder), so they work with values
 * that only exist at runtime, e.g. colors loaded from the backend - which
 * Tailwind classes can't do.
 *
 * Sub-parts of a component (label, error text, dropdown menu, options...) are
 * styled with the `styles` prop, keyed by part name, using the same
 * vocabulary (or raw CSS keys):
 *   <InputField styles={{ label: { textColor: '#111', fontSize: 14 }, error: { textColor: 'orange' } }} />
 * and `classNames` does the same for extra Tailwind classes:
 *   <InputField classNames={{ label: 'uppercase tracking-wide' }} />
 */

// Style prop -> CSS property.
const STYLE_PROP_MAP = {
  width: 'width',
  minWidth: 'minWidth',
  maxWidth: 'maxWidth',
  height: 'height',
  minHeight: 'minHeight',
  maxHeight: 'maxHeight',
  margin: 'margin',
  marginTop: 'marginTop',
  marginRight: 'marginRight',
  marginBottom: 'marginBottom',
  marginLeft: 'marginLeft',
  padding: 'padding',
  paddingTop: 'paddingTop',
  paddingRight: 'paddingRight',
  paddingBottom: 'paddingBottom',
  paddingLeft: 'paddingLeft',
  bgColor: 'backgroundColor',
  textColor: 'color',
  borderColor: 'borderColor',
  borderWidth: 'borderWidth',
  borderStyle: 'borderStyle',
  borderRadius: 'borderRadius',
  fontSize: 'fontSize',
  fontWeight: 'fontWeight',
  fontFamily: 'fontFamily',
  lineHeight: 'lineHeight',
  letterSpacing: 'letterSpacing',
  textAlign: 'textAlign',
  boxShadow: 'boxShadow',
  opacity: 'opacity',
  gap: 'gap',
};

// State props -> [CSS variable, class that reads it] (see stateStyles.css).
const STATE_PROP_MAP = {
  hoverBgColor: ['--ui-hover-bg', 'ui-hover-bg'],
  hoverTextColor: ['--ui-hover-text', 'ui-hover-text'],
  hoverBorderColor: ['--ui-hover-border', 'ui-hover-border'],
  focusColor: ['--ui-focus', 'ui-focus'],
  placeholderColor: ['--ui-placeholder', 'ui-placeholder'],
};

// Props that size/position the component as a whole. Form fields apply these
// to their outer wrapper (so label + error text follow the width) and the
// rest to the control itself.
const LAYOUT_PROPS = new Set([
  'width', 'minWidth', 'maxWidth',
  'margin', 'marginTop', 'marginRight', 'marginBottom', 'marginLeft',
]);

// CSS properties that take unitless numbers.
const UNITLESS = new Set(['fontWeight', 'opacity', 'lineHeight', 'zIndex', 'flex', 'flexGrow', 'flexShrink', 'order']);

/** Every prop name this system understands (for docs / filtering). */
export const STYLE_PROP_NAMES = [...Object.keys(STYLE_PROP_MAP), ...Object.keys(STATE_PROP_MAP)];

const isSet = (v) => v !== undefined && v !== null && v !== '';

/** 200 -> "200px", "50%" -> "50%"; unitless CSS properties keep the number. */
export const toCssValue = (cssProp, value) =>
  typeof value === 'number' && !UNITLESS.has(cssProp) ? `${value}px` : value;

/** Joins class names, skipping falsy values. */
export const cx = (...classes) => classes.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();

const TEXT_CSS_PROPS = new Set(['color', 'fontSize', 'fontWeight', 'fontFamily', 'lineHeight', 'letterSpacing', 'textAlign']);

/**
 * Splits a resolved style object into text styles and everything else. Used by
 * components whose main visible thing is a label (Checkbox, Radio, Switch...):
 * textColor/fontSize go to the label, bgColor/padding/border go to the row.
 */
export const splitTextStyle = (style = {}) => {
  const text = {};
  const box = {};
  Object.entries(style).forEach(([key, value]) => {
    (TEXT_CSS_PROPS.has(key) ? text : box)[key] = value;
  });
  return { text, box };
};

/**
 * Converts a style object written in the style-prop vocabulary (plus any raw
 * CSS keys) into `{ style, className }`. Used for `styles.<part>` entries.
 */
export const resolveStyle = (input = {}) => {
  const style = {};
  const classes = [];
  if (!input) return { style, className: '' };

  Object.entries(input).forEach(([key, value]) => {
    if (!isSet(value)) return;
    if (STATE_PROP_MAP[key]) {
      const [cssVar, cls] = STATE_PROP_MAP[key];
      style[cssVar] = value;
      classes.push(cls);
    } else {
      const cssProp = STYLE_PROP_MAP[key] || key; // unknown keys are raw CSS
      style[cssProp] = toCssValue(cssProp, value);
    }
  });

  return { style, className: classes.join(' ') };
};

/**
 * Splits a component's props into:
 *  - outerStyle:  layout props (width/margins) for the outermost element
 *  - innerStyle:  everything else (+ the caller's own `style`) for the main control
 *  - style:       outer + inner merged, for components that are one element
 *  - stateClassName: classes that enable hover/focus/placeholder colors
 *  - styles / classNames: per-part maps (see resolveStyle / part())
 *  - rest:        all remaining props, untouched
 */
export const splitStyleProps = (props = {}) => {
  const outerStyle = {};
  const innerStyle = {};
  const stateClasses = [];
  const rest = {};

  Object.entries(props).forEach(([key, value]) => {
    if (STYLE_PROP_MAP[key]) {
      if (!isSet(value)) return;
      const cssProp = STYLE_PROP_MAP[key];
      (LAYOUT_PROPS.has(key) ? outerStyle : innerStyle)[cssProp] = toCssValue(cssProp, value);
    } else if (STATE_PROP_MAP[key]) {
      if (!isSet(value)) return;
      const [cssVar, cls] = STATE_PROP_MAP[key];
      innerStyle[cssVar] = value;
      stateClasses.push(cls);
    } else if (key !== 'style' && key !== 'styles' && key !== 'classNames') {
      rest[key] = value;
    }
  });

  Object.assign(innerStyle, props.style || {});
  const styles = props.styles || {};
  const classNames = props.classNames || {};

  return {
    outerStyle,
    innerStyle,
    style: { ...outerStyle, ...innerStyle },
    stateClassName: stateClasses.join(' '),
    styles,
    classNames,
    rest,
    /** `{ style, className }` for a named part, merged over optional base values. */
    part: (name, baseClassName = '', baseStyle = undefined) => {
      const resolved = resolveStyle(styles[name]);
      return {
        className: cx(baseClassName, resolved.className, classNames[name]),
        style: baseStyle ? { ...baseStyle, ...resolved.style } : resolved.style,
      };
    },
  };
};
