// Animations of the vendor's website, set only by the platform owner in the
// layout file (the vendor can't change them). A fixed list: every animation
// is built once in CSS (Frontend/src/index.css), the layout only names it.
// Frontend copy: Frontend/src/site/siteConstants.js (keep in sync).
//
// Four kinds:
//   entrance  - a node appears when it scrolls into view (node.animate)
//   hover     - a component reacts to the mouse (node.hover)
//   behaviour - how a component moves: BannerSlider transition, AnnouncementBar
//               mode, Navbar onScroll (node.props, see componentDesignConstants.js)
//   page      - the change from one page to another (theme.animation.pageTransition)

const ENTRANCE_ANIMATIONS = Object.freeze([
    'none', 'fadeIn', 'fadeUp', 'fadeDown', 'slideLeft', 'slideRight', 'zoomIn', 'zoomOut', 'flipUp'
]);
const ANIMATION_NONE = 'none';

const HOVER_EFFECTS = Object.freeze(['none', 'lift', 'grow', 'glow', 'zoomImage']);
const ANIMATION_SPEEDS = Object.freeze(['fast', 'normal', 'slow']);
const PAGE_TRANSITIONS = Object.freeze(['none', 'fade', 'fadeUp']);

// Component behaviour (node.props).
const NAVBAR_SCROLL_EFFECTS = Object.freeze(['none', 'shrink', 'shadow']);
const BANNER_TRANSITIONS = Object.freeze(['slide', 'fade', 'zoom']);
const ANNOUNCEMENT_MODES = Object.freeze(['rotate', 'scroll']);

const ANIMATION_LIMITS = Object.freeze({
    MAX_DELAY_MS: 2000,
    MIN_BANNER_INTERVAL_SECONDS: 3,
    MAX_BANNER_INTERVAL_SECONDS: 15
});

// The theme's animation when the layout file gives none (per key).
const DEFAULT_ANIMATION = Object.freeze({
    entrance: 'fadeUp',     // for the components below without their own `animate`
    hover: 'lift',          // for the components below without their own `hover`
    speed: 'normal',        // for every animation without its own speed
    pageTransition: 'fade'
});

// Components that take the theme's entrance / hover when the node gives none.
// The bars at the top (Navbar, AnnouncementBar) only animate when asked.
const ENTRANCE_DEFAULT_COMPONENTS = Object.freeze(['Sidebar', 'Hero', 'Card', 'Footer', 'ContactDetails', 'BannerSlider']);
const HOVER_DEFAULT_COMPONENTS = Object.freeze(['Card']);

module.exports = {
    ENTRANCE_ANIMATIONS,
    ANIMATION_NONE,
    HOVER_EFFECTS,
    ANIMATION_SPEEDS,
    PAGE_TRANSITIONS,
    NAVBAR_SCROLL_EFFECTS,
    BANNER_TRANSITIONS,
    ANNOUNCEMENT_MODES,
    ANIMATION_LIMITS,
    DEFAULT_ANIMATION,
    ENTRANCE_DEFAULT_COMPONENTS,
    HOVER_DEFAULT_COMPONENTS
};
