// Same values as Backend/constants/layoutConstants.js. Keep them in sync.

export const NODE_TYPES = Object.freeze({
  ROW: 'row',
  COLUMN: 'column',
  GRID: 'grid',
  COMPONENT: 'component',
  // Only inside a component's design (componentDesignConstants.js).
  PART: 'part',
  OUTLET: 'outlet',
});

// Component keys a layout may use (LAYOUT_COMPONENTS[*].key).
export const COMPONENT_KEYS = Object.freeze({
  NAVBAR: 'Navbar',
  SIDEBAR: 'Sidebar',
  HERO: 'Hero',
  CARD: 'Card',
  FOOTER: 'Footer',
  CONTACT_DETAILS: 'ContactDetails',
  BANNER_SLIDER: 'BannerSlider',
  ANNOUNCEMENT_BAR: 'AnnouncementBar',
});

// THEME_COLOR_TOKENS -> the CSS variable each one sets (src/index.css).
export const THEME_COLOR_VARS = Object.freeze({
  primary: '--site-primary',
  onPrimary: '--site-on-primary',
  background: '--site-background',
  surface: '--site-surface',
  text: '--site-text',
  textMuted: '--site-text-muted',
  heading: '--site-heading',
  border: '--site-border',
});

// FONT_FAMILIES, with the fallback each one needs.
export const SERIF_FONTS = Object.freeze(['Lora', 'Merriweather', 'Playfair Display']);

export const HEX_COLOR_PATTERN = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
export const COLOR_NAME_PATTERN = /^[a-z][a-zA-Z0-9]{0,29}$/;
export const SIZE_PERCENT_PATTERN = /^([1-9]|[1-9][0-9]|100)%$/;
export const EXTERNAL_LINK_PATTERN = /^(https?:|mailto:|tel:)/i;

// Animations (Backend/constants/animationConstants.js). The keyframes and
// hover effects are in src/index.css.
export const ANIMATION_NONE = 'none';
// node.animate.speed -> milliseconds.
export const ANIMATION_DURATIONS = Object.freeze({ fast: 400, normal: 700, slow: 1100 });
// animate.stagger: each child starts this much after the one before (up to MAX_STAGGERED children).
export const STAGGER_STEP_MS = 120;
export const MAX_STAGGERED = 12;
