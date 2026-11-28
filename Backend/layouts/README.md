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
    "fonts": { "heading": "Playfair Display", "body": "Inter" }
  },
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

**Merge rules:** colours and fonts one by one; `shell` as a whole; pages one by one (`null` removes a page, a given `tree` replaces the template's tree); menus one by one. Colours or fonts nobody sets use the platform defaults.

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
- `type` - `row` (side by side; stacked on phones), `column` (one below another), `component`, `outlet`.
- `component` - `Navbar`, `Sidebar`, `Hero`, `Card`, `Footer`, `ContactDetails`, `BannerSlider`, `AnnouncementBar`.
- `props` - Navbar: `sticky` (true/false). Hero: `height` (`sm`, `md`, `lg`, `screen`).
- `gap` (between children: `none`, `sm`, `md`, `lg`, `xl`), `padding` (inside: `none`, `sm`, `md`, `lg`), `contained` (true = centred maximum width) - rows and columns only.
- `size` - width inside a row: a share `1`-`12` or a percentage `"25%"`.
- `colors` - overrides for this node and its children: `{ "surface": "accent1" }` or `{ "surface": "#FEF3C7" }`.

### Pages

`path` (`/`, `/about`, `/services/web-design`; one page must be `/`), `title` (max 70), `description` (max 160), `hideShell` (shell node ids not shown on this page, e.g. `["sidebar"]`), `tree`.

### Links

`href` is a page / section of the layout (`/about`, `/about#team`, `#team`) - the script checks it exists - or an `https://`, `http://`, `mailto:` or `tel:` address. `newTab: true` opens it in a new tab.

### Limits

300 nodes in all, 8 levels deep, 24 children per row / column, 20 pages, 15 links per menu.
