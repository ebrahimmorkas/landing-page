// The vendor's website layout (LayoutMaster) and the vendor-edited content of
// its components (PageContent). The platform owner writes a layout as a JSON
// file (Backend/layouts/) and saves it with `npm run apply-layout`; the vendor
// only fills in the content. Frontend copy: Frontend/src/site/siteConstants.js
// (keep in sync).

const { DEFAULT_ANIMATION } = require('./animationConstants');

// Bump when the layout structure changes in a way old documents can't be
// read with, and migrate the saved layouts (re-apply their files).
//   2 - component designs (node.design) and complete node.props
//   3 - animations (theme.animation, node.animate / node.hover)
const LAYOUT_SCHEMA_VERSION = 3;

// A node of a layout tree.
//   row       - children side by side (stacked on phones)
//   column    - children one below another
//   grid      - children in a grid of node.columns columns (one column on phones)
//   component - one component of LAYOUT_COMPONENTS
//   outlet    - only in the shell: where the current page's tree is shown
const LAYOUT_NODE_TYPES = Object.freeze({
    ROW: 'row',
    COLUMN: 'column',
    GRID: 'grid',
    COMPONENT: 'component',
    OUTLET: 'outlet'
});

const LAYOUT_NODE_TYPE_VALUES = Object.freeze(Object.values(LAYOUT_NODE_TYPES));

// Every component a layout may use. `hasContent` = the vendor fills it in
// (Page Content module, one PageContent document per node); the others show
// data from elsewhere (CompanySettings, a module, the layout's navigation).
//   menu      - the layout navigation menu it shows (NAVIGATION_MENUS)
const LAYOUT_COMPONENTS = Object.freeze({
    NAVBAR: { key: 'Navbar', label: 'Navbar', hasContent: false, menu: 'navbar' },
    SIDEBAR: { key: 'Sidebar', label: 'Sidebar', hasContent: true, menu: 'sidebar' },
    HERO: { key: 'Hero', label: 'Hero', hasContent: true, menu: null },
    CARD: { key: 'Card', label: 'Card', hasContent: true, menu: null },
    FOOTER: { key: 'Footer', label: 'Footer', hasContent: false, menu: 'footer' },
    CONTACT_DETAILS: { key: 'ContactDetails', label: 'Contact details', hasContent: false, menu: null },
    BANNER_SLIDER: { key: 'BannerSlider', label: 'Banner slider', hasContent: false, menu: null },
    ANNOUNCEMENT_BAR: { key: 'AnnouncementBar', label: 'Announcement bar', hasContent: false, menu: null }
});

const LAYOUT_COMPONENT_KEYS = Object.freeze(Object.values(LAYOUT_COMPONENTS).map((component) => component.key));
const CONTENT_COMPONENT_KEYS = Object.freeze(
    Object.values(LAYOUT_COMPONENTS).filter((component) => component.hasContent).map((component) => component.key)
);
const COMPONENTS_BY_KEY = Object.freeze(
    Object.fromEntries(Object.values(LAYOUT_COMPONENTS).map((component) => [component.key, component]))
);

// Owner-set component options (node.props; which component takes which:
// COMPONENT_PROP_DEFAULTS in componentDesignConstants.js).
const HERO_HEIGHTS = Object.freeze(['sm', 'md', 'lg', 'screen']);

// Space between the children of a row / column / grid (default md).
const LAYOUT_GAPS = Object.freeze(['none', 'sm', 'md', 'lg', 'xl']);
// Space inside a row / column, around its children (default none).
const LAYOUT_PADDINGS = Object.freeze(['none', 'sm', 'md', 'lg']);

// The named colours every theme has. A vendor may add extra named colours
// (e.g. accent1) and a node may override any of them for itself and its
// children (node.colors).
const THEME_COLOR_TOKENS = Object.freeze([
    'primary',      // buttons, links, highlights
    'onPrimary',    // text on a primary-coloured background
    'background',   // page background
    'surface',      // cards, sidebar, navbar background
    'text',         // normal text
    'textMuted',    // secondary text
    'heading',      // headings
    'border'        // lines and borders
]);

// Used for any token a layout file leaves out.
const DEFAULT_THEME = Object.freeze({
    colors: Object.freeze({
        primary: '#2563EB',
        onPrimary: '#FFFFFF',
        background: '#FFFFFF',
        surface: '#F8FAFC',
        text: '#334155',
        textMuted: '#64748B',
        heading: '#0F172A',
        border: '#E2E8F0'
    }),
    fonts: Object.freeze({
        heading: 'Poppins',
        body: 'Inter'
    }),
    // animationConstants.js
    animation: DEFAULT_ANIMATION
});

// Fonts a theme may use (loaded from Google Fonts by the website).
const FONT_FAMILIES = Object.freeze([
    'Inter',
    'Poppins',
    'Roboto',
    'Open Sans',
    'Lato',
    'Montserrat',
    'Nunito',
    'Raleway',
    'Lora',
    'Merriweather',
    'Playfair Display'
]);

// The link lists a layout defines (set by the platform owner).
const NAVIGATION_MENUS = Object.freeze(['navbar', 'sidebar', 'footer']);

const LAYOUT_LIMITS = Object.freeze({
    MAX_DEPTH: 8,               // rows/columns inside each other
    MAX_NODES: 300,             // nodes of the shell + every page together
    MAX_CHILDREN: 24,           // children of one row / column / grid
    MAX_PAGES: 20,
    MAX_LINKS_PER_MENU: 15,
    MAX_EXTRA_COLORS: 10,
    MAX_SIZE_SHARE: 12,         // node.size as a share (1-12)
    PAGE_TITLE_MAX: 70,
    PAGE_DESCRIPTION_MAX: 160,
    LINK_LABEL_MAX: 40,
    LINK_HREF_MAX: 500,
    TEMPLATE_NAME_MAX: 50
});

// node.id - unique across the whole layout (shell + every page), so a link
// can point at it (#id) and PageContent can be keyed by it.
const NODE_ID_PATTERN = /^[a-zA-Z][a-zA-Z0-9_-]{0,49}$/;
// '/', '/about', '/services/web-design'
const PAGE_PATH_PATTERN = /^\/([a-z0-9]+(-[a-z0-9]+)*(\/[a-z0-9]+(-[a-z0-9]+)*)*)?$/;
const PAGE_KEY_PATTERN = /^[a-z][a-zA-Z0-9]{0,29}$/;
// Extra theme colour names: accent1, brandGold...
const COLOR_NAME_PATTERN = /^[a-z][a-zA-Z0-9]{0,29}$/;
const HEX_COLOR_PATTERN = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
// A link inside the website: '/about', '/about#team', '#team'.
const INTERNAL_LINK_PATTERN = /^(\/([a-z0-9]+(-[a-z0-9]+)*(\/[a-z0-9]+(-[a-z0-9]+)*)*)?)?(#[a-zA-Z][a-zA-Z0-9_-]{0,49})?$/;
// Any other link must use one of these.
const EXTERNAL_LINK_SCHEMES = Object.freeze(['http', 'https', 'mailto', 'tel']);
// node.size as a fixed share of the row's width: '25%'.
const SIZE_PERCENT_PATTERN = /^([1-9]|[1-9][0-9]|100)%$/;

// What the vendor may enter per content component (Page Content module).
const PAGE_CONTENT_LIMITS = Object.freeze({
    HERO_HEADING_MAX: 120,
    HERO_SUBHEADING_MAX: 300,
    HERO_BUTTONS_MAX: 2,
    CARD_TITLE_MAX: 80,
    CARD_DESCRIPTION_MAX: 400,
    SIDEBAR_TEXT_MAX: 500,
    BUTTON_LABEL_MAX: 40
});

// The PageContent data fields that hold an image id (a MediaAsset of module
// pageContentImage), per component.
const CONTENT_IMAGE_FIELDS = Object.freeze({
    Hero: Object.freeze(['image']),
    Card: Object.freeze(['image']),
    Sidebar: Object.freeze([])
});

module.exports = {
    LAYOUT_SCHEMA_VERSION,
    LAYOUT_NODE_TYPES,
    LAYOUT_NODE_TYPE_VALUES,
    LAYOUT_COMPONENTS,
    LAYOUT_COMPONENT_KEYS,
    CONTENT_COMPONENT_KEYS,
    COMPONENTS_BY_KEY,
    HERO_HEIGHTS,
    LAYOUT_GAPS,
    LAYOUT_PADDINGS,
    THEME_COLOR_TOKENS,
    DEFAULT_THEME,
    FONT_FAMILIES,
    NAVIGATION_MENUS,
    LAYOUT_LIMITS,
    NODE_ID_PATTERN,
    PAGE_PATH_PATTERN,
    PAGE_KEY_PATTERN,
    COLOR_NAME_PATTERN,
    HEX_COLOR_PATTERN,
    INTERNAL_LINK_PATTERN,
    EXTERNAL_LINK_SCHEMES,
    SIZE_PERCENT_PATTERN,
    PAGE_CONTENT_LIMITS,
    CONTENT_IMAGE_FIELDS
};
