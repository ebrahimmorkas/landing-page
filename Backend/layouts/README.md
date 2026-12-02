# Vendor website layouts

Each vendor's website layout (LayoutMaster) is written from a JSON file in this folder with:

```bash
# from Backend/
npm run apply-layout -- --file layouts/vendors/acme.json --dry-run            # only check the file
npm run apply-layout -- --file layouts/vendors/acme.json --vendor <vendorId>  # check and save it
```

The script merges the file with its template, checks everything (every problem is listed with where it is in the file), saves the layout and clears the vendor's cached layout, so the website shows the new layout at once. Nothing is saved while there is a problem.

The vendor fills in the content of the sections (Hero, Card, Sidebar) in the admin panel's **Page Content** module. Company name, logo, contact details and social links come from **Company Settings**.

## Folders

- `templates/` - complete layouts to start from (`layout1.json`, `layout2.json`).
- `vendors/` - one file per vendor. It names a template with `extends` and contains **only what is different** (links, colours, a page...). Improve a template and re-apply the vendor files to update every vendor that uses it.

## File format

```jsonc
{
  "extends": "layout1",                          // optional: templates/layout1.json
  "theme": {
    "colors": { "primary": "#E11D48", "accent1": "#FEF3C7" },
    "fonts": { "heading": "Playfair Display", "body": "Inter" },
    "animation": { "entrance": "fadeUp", "hover": "lift", "speed": "normal", "pageTransition": "fade" }
  },
  "designs": { ... },                            // the layout inside components (see below)
  "shell": { ... },                              // shown on every page; replaces the template's
  "pages": {
    "home":  { "title": "Acme - Home" },          // merged with the template's page
    "about": null,                                // removes the template's page
    "blog":  { "path": "/blog", "title": "Blog", "tree": { ... } }   // a new page
  },
  "navigation": {                                 // each menu given replaces the template's
    "navbar":  [ { "label": "Home", "href": "/" }, { "label": "Blog", "href": "https://blog.acme.com", "newTab": true } ],
    "sidebar": [],
    "footer":  []
  }
}
```

**Merge rules:** colours, fonts and animation settings one by one; designs one by one (`null` removes one); `shell` as a whole; pages one by one (`null` removes a page, a given `tree` replaces the template's tree); menus one by one. Colours or fonts nobody sets use the platform defaults.

### Theme

| Colour | Used for |
|---|---|
| `primary` | buttons, links, highlights |
| `onPrimary` | text on a primary background |
| `background` | page background |
| `surface` | cards, navbar, sidebar, footer |
| `text` / `textMuted` / `heading` | normal / secondary / heading text |
| `border` | lines and borders |

Up to 10 extra named colours (e.g. `accent1`) can be added and used in a node's `colors`.
Fonts: Inter, Poppins, Roboto, Open Sans, Lato, Montserrat, Nunito, Raleway, Lora, Merriweather, Playfair Display.

### Nodes (the trees in `shell` and `pages.*.tree`)

```jsonc
{ "id": "main", "type": "row", "gap": "lg", "padding": "md", "contained": true, "children": [
    { "id": "sidebar", "type": "component", "component": "Sidebar", "size": "20%" },
    { "id": "content", "type": "column", "children": [
        { "id": "outlet", "type": "outlet" },                 // shell only: the page goes here
        { "id": "footer", "type": "component", "component": "Footer" }
    ] }
] }
```

- `id` - unique across the shell and **every** page; links use it (`/about#team`) and the vendor's content is saved under it. Renaming an id loses the link to its content (the old content is kept, just not shown).
- `type` - `row` (side by side; stacked on phones), `column` (one below another), `grid` (`columns` 1-6 from tablets up, one column on phones), `component`, `outlet`.
- `component` - `Navbar`, `Sidebar`, `Hero`, `Card`, `Footer`, `ContactDetails`, `BannerSlider`, `AnnouncementBar`.
- `props` - the component's box (all optional; see *Component options* below).
- `design` - the layout inside the component: a design name or a design tree (see *Component designs*).
- Rows / columns / grids: `gap` (between children: `none`, `sm`, `md`, `lg`, `xl`), `padding` (inside: `none`, `sm`, `md`, `lg`), `contained` (true = centred maximum width), `align` (children across: `start`, `center`, `end`, `stretch`), `justify` (children along: `start`, `center`, `end`, `between`), `border` (`none`, `top`, `bottom`, `all`); rows also `stack` (false = stay side by side on phones); grids `columns`.
- `hideOn` - any node: `mobile` or `desktop`.
- `animate`, `hover` - see *Animations*.
- `size` - width inside a row: a share `1`-`12` or a percentage `"25%"`.
- `colors` - overrides for this node and its children: `{ "surface": "accent1" }` or `{ "surface": "#FEF3C7" }`.

### Component options (`props`)

Every option is optional; the defaults give the standard look.

| Component | Options (default) |
|---|---|
| Navbar | `sticky` (false), `contained` (true), `padding` (sm = height), `border` (true, line below), `shadow` (false), `rounded` (false), `onScroll` (none: `none`, `shrink`, `shadow` once the page scrolls) |
| Sidebar | `sticky` (true, from tablets up), `padding` (md), `border` (true), `shadow` (true), `rounded` (true) |
| Hero | `height` (md: `sm`, `md`, `lg`, `screen`), `padding` (lg), `border` (false), `shadow` (true), `rounded` (true) |
| Card | `padding` (none - the design adds its own), `border`, `shadow`, `rounded` (all true) |
| Footer | `contained` (true), `padding` (lg), `border` (true, line above), `shadow`, `rounded` (false) |
| ContactDetails | `padding` (none), `border`, `shadow`, `rounded` (false) |
| BannerSlider | `transition` (slide: `slide`, `fade`, `zoom`), `interval` (6: seconds per banner, 3-15) |
| AnnouncementBar | `mode` (rotate: `rotate` = one at a time, `scroll` = a moving line) |

### Component designs (the layout inside a component)

A design places a component's **parts** with the same `row` / `column` / `grid` containers as the page (no ids needed). Put only the parts you want - a part left out is not shown, and the vendor isn't asked for its content.

```jsonc
// A card with the image on the left and the text on the right:
{ "type": "row", "gap": "lg", "align": "center", "children": [
    { "type": "part", "part": "image", "size": 1, "ratio": "square", "rounded": true },
    { "type": "column", "gap": "sm", "size": 2, "children": [
        { "type": "part", "part": "title", "textSize": "2xl" },
        { "type": "part", "part": "description" },
        { "type": "part", "part": "button", "buttonStyle": "solid" }
    ] }
] }
```

Three ways to give a component its design:

1. **On the node** - `"design": { ...tree... }` (only this node).
2. **By name** - define it once in `designs` and use `"design": "cardSide"` on any node:
   ```jsonc
   "designs": {
     "cardSide": { "component": "Card", "props": { "padding": "md" }, "tree": { ... } },
     "heroLeft": { "component": "Hero", "default": true, "tree": { ... } }
   }
   ```
   `props` here are defaults for the nodes using the design (a node's own `props` win).
3. **As the default** - `"default": true` (one per component): every node of that component without its own `design` uses it.

Nothing given = the built-in design (the standard look). In a design row, a child without `size` takes only the width it needs (in page rows, children share the width equally). `layouts/vendors/example-vendor.json` uses all three.

**Parts:**

| Component | Parts |
|---|---|
| Navbar | `brand` (logo + name), `logo`, `name`, `links` (on phones: a menu button) |
| Sidebar | `brand`, `logo`, `name`, `text` (vendor), `links` |
| Hero | `heading`, `subheading`, `buttons`, `image` (vendor). Without an `image` part the image is the background. |
| Card | `image`, `title`, `description`, `button` (vendor) |
| Footer | `brand`, `logo`, `name`, `social`, `contact` (all contact details as a list), `links`, `copyright` |
| ContactDetails | `phone`, `email`, `whatsapp`, `address`, `openingHours`, `social` |

**Part options** (all optional; each part only once per design):

| Option | Parts | Values |
|---|---|---|
| `align` | all | `left`, `center`, `right` |
| `size`, `colors`, `hideOn` | all | as for nodes |
| `textSize` | text parts (heading, subheading, title, description, text, name, copyright), brand | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl` |
| `ratio` / `fit` / `rounded` | image | `auto`, `square`, `landscape` (4:3), `wide` (16:9), `portrait` (3:4) / `cover`, `contain` / true, false |
| `logoSize` | brand, logo | `sm`, `md`, `lg`, `xl` |
| `buttonStyle` / `direction` | buttons, button | `solid`, `outline`, `soft`, `text` / `row`, `column` |
| `linkStyle` / `direction` / `heading` | links | `plain`, `pill`, `underline` / `row`, `column` / a small title (max 40) |
| `direction` / `heading` | social, contact | as above |
| `itemStyle` / `showLabel` | phone, email, whatsapp, address, openingHours | `card`, `plain` / true, false |
| `animate` | all parts and design containers | see *Animations* |

Limits per design: 40 nodes, 5 levels deep, 12 children per container; 30 named designs.

### Animations

Only you set them; the vendor can't change them. Four kinds:

**1. Whole website** (`theme.animation`, every key optional):

| Key | Values (default) | Meaning |
|---|---|---|
| `entrance` | `none`, `fadeIn`, `fadeUp` (default), `fadeDown`, `slideLeft`, `slideRight`, `zoomIn`, `zoomOut`, `flipUp` | How Sidebar, Hero, Card, Footer, ContactDetails and BannerSlider appear when they scroll into view (unless the node says otherwise). Navbar and AnnouncementBar only animate when their node asks. |
| `hover` | `none`, `lift` (default), `grow`, `glow`, `zoomImage` | What Cards do under the mouse (unless the node says otherwise). |
| `speed` | `fast`, `normal` (default), `slow` | Speed of every animation without its own. |
| `pageTransition` | `none`, `fade` (default), `fadeUp` | Going from one page to another. |

**2. One node** - any node, or a part / container in a design:

```jsonc
"animate": { "type": "slideLeft", "speed": "slow", "delay": 200 }   // delay: 0-2000 ms
"animate": "none"                                                   // no animation
"animate": { "type": "none", "stagger": true }                      // row / column / grid: its children appear one after another
"hover": "glow"                                                      // components only: none, lift, grow, glow, zoomImage
```

**3. Component behaviour** - in `props`: Navbar `onScroll`, BannerSlider `transition` / `interval`, AnnouncementBar `mode` (see *Component options*).

**4. Page change** - `theme.animation.pageTransition`.

Every animation runs once (when the section first scrolls into view), and none run for visitors whose device asks for reduced motion.

### Pages

`path` (`/`, `/about`, `/services/web-design`; one page must be `/`), `title` (max 70), `description` (max 160), `hideShell` (shell node ids not shown on this page, e.g. `["sidebar"]`), `tree`.

### Links

`href` is a page / section of the layout (`/about`, `/about#team`, `#team`) - the script checks it exists - or an `https://`, `http://`, `mailto:` or `tel:` address. `newTab: true` opens it in a new tab.

### Limits

300 nodes in all, 8 levels deep, 24 children per row / column, 20 pages, 15 links per menu.
