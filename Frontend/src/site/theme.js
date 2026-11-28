import { COLOR_NAME_PATTERN, HEX_COLOR_PATTERN, SERIF_FONTS, THEME_COLOR_VARS } from './siteConstants';

// Turns the vendor's theme (LayoutMaster.theme) into CSS variables. The
// backend already validated every value; the patterns here only make sure
// nothing unexpected can ever reach a style attribute.

// The CSS variable of a colour name: a theme token, or an extra named colour
// (accent1 -> --site-x-accent1).
const colorVar = (name) => THEME_COLOR_VARS[name] || `--site-x-${name}`;

// A colour value: a hex colour, or another colour of the theme.
const colorValue = (value) => {
  if (HEX_COLOR_PATTERN.test(value)) return value;
  if (COLOR_NAME_PATTERN.test(value)) return `var(${colorVar(value)})`;
  return null;
};

const fontStack = (font) => `'${font}', ${SERIF_FONTS.includes(font) ? 'ui-serif, Georgia, serif' : 'ui-sans-serif, system-ui, sans-serif'}`;

/** The style of the website's root element: every colour and both fonts. */
export const buildThemeStyle = (theme) => {
  const style = {};
  Object.entries(theme?.colors || {}).forEach(([name, value]) => {
    if (COLOR_NAME_PATTERN.test(name) && HEX_COLOR_PATTERN.test(value)) style[colorVar(name)] = value;
  });
  if (theme?.fonts?.heading) style['--site-font-heading'] = fontStack(theme.fonts.heading);
  if (theme?.fonts?.body) style['--site-font-body'] = fontStack(theme.fonts.body);
  return style;
};

/** A node's colour overrides (node.colors), for itself and its children. null = none. */
export const buildNodeColorStyle = (colors) => {
  if (!colors) return null;
  const style = {};
  Object.entries(colors).forEach(([name, value]) => {
    // "surface": "surface" would point at itself.
    if (!COLOR_NAME_PATTERN.test(name) || name === value) return;
    const resolved = colorValue(value);
    if (resolved) style[colorVar(name)] = resolved;
  });
  return Object.keys(style).length ? style : null;
};

/** Loads the theme's fonts from Google Fonts once (one <link> for both). */
export const loadThemeFonts = (fonts) => {
  const families = [...new Set([fonts?.heading, fonts?.body].filter(Boolean))];
  if (families.length === 0) return;
  const query = families.map((family) => `family=${encodeURIComponent(family).replace(/%20/g, '+')}:wght@400;500;600;700`).join('&');
  const href = `https://fonts.googleapis.com/css2?${query}&display=swap`;
  if (document.querySelector(`link[data-site-fonts][href="${href}"]`)) return;
  document.querySelectorAll('link[data-site-fonts]').forEach((link) => link.remove());
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  link.dataset.siteFonts = 'true';
  document.head.appendChild(link);
};
