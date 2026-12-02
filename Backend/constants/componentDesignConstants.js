// The layout INSIDE a component ("design"), set by the platform owner in the
// layout file. A design is a small tree of the same row / column / grid
// containers as the page layout; its leaves are the component's PARTS
// (a Card's image, title, description, button...). The owner places only
// the parts they want, where they want, with their own options. Nothing is
// compulsory: a part left out is simply not shown.
//
// `npm run apply-layout` resolves every component node to a complete
// `node.design` tree and complete `node.props` before saving, so the website
// never needs these defaults. Frontend: Frontend/src/site/design/.

// Nodes of a design tree (containers are shared with the page layout).
const DESIGN_NODE_TYPES = Object.freeze({
    ROW: 'row',
    COLUMN: 'column',
    GRID: 'grid',
    PART: 'part'
});

const DESIGN_NODE_TYPE_VALUES = Object.freeze(Object.values(DESIGN_NODE_TYPES));

// Container options (page layout rows / columns / grids and design containers).
const CONTAINER_ALIGNS = Object.freeze(['start', 'center', 'end', 'stretch']);   // cross axis
const CONTAINER_JUSTIFIES = Object.freeze(['start', 'center', 'end', 'between']); // main axis
const CONTAINER_BORDERS = Object.freeze(['none', 'top', 'bottom', 'all']);
const HIDE_ON = Object.freeze(['mobile', 'desktop']);
const MAX_GRID_COLUMNS = 6;

// Part options.
const PART_ALIGNS = Object.freeze(['left', 'center', 'right']);
const TEXT_SIZES = Object.freeze(['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', '4xl']);
const IMAGE_RATIOS = Object.freeze(['auto', 'square', 'landscape', 'wide', 'portrait']); // -, 1:1, 4:3, 16:9, 3:4
const IMAGE_FITS = Object.freeze(['cover', 'contain']);
const LOGO_SIZES = Object.freeze(['sm', 'md', 'lg', 'xl']);
const BUTTON_STYLES = Object.freeze(['solid', 'outline', 'soft', 'text']);
const LINK_STYLES = Object.freeze(['plain', 'pill', 'underline']);
const DIRECTIONS = Object.freeze(['row', 'column']);
const ITEM_STYLES = Object.freeze(['card', 'plain']);
const PART_HEADING_MAX = 40;

// What kind of part each part is decides the options it accepts (besides
// the common ones: align, size, colors, hideOn).
const PART_KIND_OPTIONS = Object.freeze({
    text: Object.freeze(['textSize']),
    image: Object.freeze(['ratio', 'fit', 'rounded']),
    brand: Object.freeze(['logoSize', 'textSize']),
    logo: Object.freeze(['logoSize']),
    action: Object.freeze(['buttonStyle', 'direction']),
    links: Object.freeze(['linkStyle', 'direction', 'heading']),
    social: Object.freeze(['direction', 'heading']),
    contact: Object.freeze(['direction', 'heading']),
    contactItem: Object.freeze(['itemStyle', 'showLabel'])
});

const COMMON_PART_OPTIONS = Object.freeze(['align', 'size', 'colors', 'hideOn']);

// The parts of each component (part name -> kind). Components not listed
// (BannerSlider, AnnouncementBar) have no design.
//   brand    - logo + company name together (CompanySettings)
//   logo     - only the logo        name - only the company name
//   links    - the layout's menu of that component (navigation.*)
//   social   - CompanySettings.socialLinks icons
//   contact  - every contact detail as one list (Footer)
const COMPONENT_PARTS = Object.freeze({
    Navbar: Object.freeze({ brand: 'brand', logo: 'logo', name: 'text', links: 'links' }),
    Sidebar: Object.freeze({ brand: 'brand', logo: 'logo', name: 'text', text: 'text', links: 'links' }),
    Hero: Object.freeze({ heading: 'text', subheading: 'text', image: 'image', buttons: 'action' }),
    Card: Object.freeze({ image: 'image', title: 'text', description: 'text', button: 'action' }),
    Footer: Object.freeze({
        brand: 'brand', logo: 'logo', name: 'text', social: 'social', contact: 'contact', links: 'links', copyright: 'text'
    }),
    ContactDetails: Object.freeze({
        phone: 'contactItem', email: 'contactItem', whatsapp: 'contactItem', address: 'contactItem',
        openingHours: 'contactItem', social: 'social'
    })
});

const DESIGN_COMPONENT_KEYS = Object.freeze(Object.keys(COMPONENT_PARTS));

// Vendor content (PageContent.data) per content component, and how the
// design decides which fields the vendor is asked for:
//   fields          - every field (a field is asked for when its part is in the design)
//   always          - asked for even without a part (Hero image = background when not placed)
//   requiredIfShown - must be filled in when its part is in the design
const CONTENT_FIELD_RULES = Object.freeze({
    Hero: Object.freeze({
        fields: Object.freeze(['heading', 'subheading', 'image', 'buttons']),
        always: Object.freeze(['image']),
        requiredIfShown: Object.freeze(['heading'])
    }),
    Card: Object.freeze({
        fields: Object.freeze(['title', 'description', 'image', 'button']),
        always: Object.freeze([]),
        requiredIfShown: Object.freeze(['title'])
    }),
    Sidebar: Object.freeze({
        fields: Object.freeze(['text']),
        always: Object.freeze([]),
        requiredIfShown: Object.freeze([])
    })
});

// Owner-set box options of each component (node.props) and their defaults.
// A key not listed for a component is not allowed on it.
//   padding  - space inside the box        border / shadow / rounded - the box's look
//   contained- content kept within a centred maximum width (full-width bars)
//   sticky   - stays in view while scrolling (Navbar: at the top; Sidebar: from md up)
//   height   - Hero minimum height
//   onScroll - Navbar while the page scrolls: none | shrink | shadow
//   transition / interval - BannerSlider: slide | fade | zoom, seconds per banner
//   mode     - AnnouncementBar: rotate (one at a time) | scroll (moving line)
const COMPONENT_PROP_DEFAULTS = Object.freeze({
    Navbar: Object.freeze({ sticky: false, contained: true, padding: 'sm', border: true, shadow: false, rounded: false, onScroll: 'none' }),
    Sidebar: Object.freeze({ sticky: true, padding: 'md', border: true, shadow: true, rounded: true }),
    Hero: Object.freeze({ height: 'md', padding: 'lg', border: false, shadow: true, rounded: true }),
    Card: Object.freeze({ padding: 'none', border: true, shadow: true, rounded: true }),
    Footer: Object.freeze({ contained: true, padding: 'lg', border: true, shadow: false, rounded: false }),
    ContactDetails: Object.freeze({ padding: 'none', border: false, shadow: false, rounded: false }),
    BannerSlider: Object.freeze({ transition: 'slide', interval: 6 }),
    AnnouncementBar: Object.freeze({ mode: 'rotate' })
});

const DESIGN_LIMITS = Object.freeze({
    MAX_DEPTH: 5,               // containers inside each other in one design
    MAX_NODES: 40,              // nodes of one design
    MAX_CHILDREN: 12,           // children of one design container
    MAX_DESIGNS: 30,            // named designs in a layout file
    MAX_TOTAL_NODES: 4000       // design nodes of the whole layout, after resolving
});

// A named design in a layout file: "cardSide", "heroCentered".
const DESIGN_NAME_PATTERN = /^[a-zA-Z][a-zA-Z0-9]{0,29}$/;

// Used when neither the node nor the layout gives a design (the original
// look of each component).
const part = (name, options = {}) => {
    try {
        return { type: DESIGN_NODE_TYPES.PART, part: name, ...options };
    } catch (error) {
        throw error;
    }
};

const BUILT_IN_DESIGNS = Object.freeze({
    Navbar: {
        type: 'row', gap: 'md', align: 'center', justify: 'between', stack: false,
        children: [part('brand'), part('links', { direction: 'row', linkStyle: 'pill' })]
    },
    Sidebar: {
        type: 'column', gap: 'md',
        children: [
            part('brand', { logoSize: 'lg', textSize: 'xl' }),
            part('text', { textSize: 'sm' }),
            part('links', { direction: 'column', linkStyle: 'pill' })
        ]
    },
    Hero: {
        type: 'column', gap: 'md', justify: 'center',
        children: [
            part('heading', { textSize: '4xl' }),
            part('subheading', { textSize: 'lg' }),
            part('buttons', { buttonStyle: 'solid', direction: 'row' })
        ]
    },
    Card: {
        type: 'column', gap: 'none',
        children: [
            part('image', { ratio: 'landscape' }),
            {
                type: 'column', gap: 'sm', padding: 'md',
                children: [
                    part('title', { textSize: 'lg' }),
                    part('description', { textSize: 'sm' }),
                    part('button', { buttonStyle: 'text' })
                ]
            }
        ]
    },
    Footer: {
        type: 'column', gap: 'lg',
        children: [
            {
                type: 'grid', columns: 3, gap: 'lg',
                children: [
                    { type: 'column', gap: 'md', children: [part('brand'), part('social', { direction: 'row' })] },
                    part('contact', { heading: 'Contact' }),
                    part('links', { heading: 'Links', direction: 'column', linkStyle: 'plain' })
                ]
            },
            { type: 'column', border: 'top', padding: 'sm', children: [part('copyright', { textSize: 'xs' })] }
        ]
    },
    ContactDetails: {
        type: 'grid', columns: 3, gap: 'md',
        children: [
            part('phone', { itemStyle: 'card' }),
            part('email', { itemStyle: 'card' }),
            part('whatsapp', { itemStyle: 'card' }),
            part('address', { itemStyle: 'card' }),
            part('openingHours', { itemStyle: 'card' })
        ]
    }
});

module.exports = {
    DESIGN_NODE_TYPES,
    DESIGN_NODE_TYPE_VALUES,
    CONTAINER_ALIGNS,
    CONTAINER_JUSTIFIES,
    CONTAINER_BORDERS,
    HIDE_ON,
    MAX_GRID_COLUMNS,
    PART_ALIGNS,
    TEXT_SIZES,
    IMAGE_RATIOS,
    IMAGE_FITS,
    LOGO_SIZES,
    BUTTON_STYLES,
    LINK_STYLES,
    DIRECTIONS,
    ITEM_STYLES,
    PART_HEADING_MAX,
    PART_KIND_OPTIONS,
    COMMON_PART_OPTIONS,
    COMPONENT_PARTS,
    DESIGN_COMPONENT_KEYS,
    CONTENT_FIELD_RULES,
    COMPONENT_PROP_DEFAULTS,
    DESIGN_LIMITS,
    DESIGN_NAME_PATTERN,
    BUILT_IN_DESIGNS
};
