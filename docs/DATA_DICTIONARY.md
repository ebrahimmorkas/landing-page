# Data Dictionary

What every field of every model means. **Keep this file in sync with `Backend/models/`**: any change to a model (new field, removed field, changed type/default/meaning) must be reflected here in the same change.

Legend: **Req** = required · **Idx** = indexed · `—` = no default.

---

## Common fields

### `vendorIdField` (`models/common/baseFields.js`)
Spread into every vendor-owned model.

| Field | Type | Req | Idx | Default | Meaning |
|---|---|---|---|---|---|
| vendorId | ObjectId | ✔ | ✔ | — | The vendor (tenant) that owns the record. Equals `Vendor._id`. Always taken from `req.vendorId`, never from the client. |

### `auditFields` (`models/common/baseFields.js`)
Spread into **every** model. Written only through `utils/audit.js`.

| Field | Type | Req | Idx | Default | Meaning |
|---|---|---|---|---|---|
| status | String `'A' \| 'I' \| 'D'` | ✔ | | `'A'` | A = active, I = inactive (kept but switched off), D = soft-deleted (hidden from every query: filter with `status: { $in: ['A', 'I'] }`, which is what the partial indexes match). |
| createdBy | ObjectId | | | — | User who created the record (null when created by a visitor registering or directly in the DB). |
| updatedBy | ObjectId | | | — | User who last changed the record. |
| deletedBy | ObjectId | | | — | User who soft-deleted the record. |
| activeMarkedBy | ObjectId | | | — | User who last set status to A. |
| activeMarkedDate | Date | | | null | When status was last set to A. |
| inActiveMarkedBy | ObjectId | | | null | User who last set status to I. |
| inActiveMarkedDate | Date | | | null | When status was last set to I. |
| deletedDate | Date | | | null | When the record was soft-deleted. |

Every model also has `createdAt` / `updatedAt` (Mongoose `timestamps: true`).

The *By fields are **not indexed** (nothing queries them; an index on each would cost disk, RAM and write speed on every collection). If a screen ever needs to filter by one, add a compound index starting with `vendorId` to that model only. Index changes reach the database with `npm run sync-indexes` (`autoIndex` is off in production).

### Feature flags (`models/common/featureFlagFields.js`)
Spread into **WebsiteMaster** and **CompanyMaster** with identical names. One Boolean per entry in `constants/featureConstants.js`, default `false`. What each flag does is listed in [FEATURE_MATRIX.md](FEATURE_MATRIX.md).

| Field | Type | Default | Meaning |
|---|---|---|---|
| isLoginFeatureOn | Boolean | false | Website visitors (role `user`) can register, log in and reset their password. |
| isRoleMasterFeatureOn | Boolean | false | The vendor can create roles (Role Master) and staff accounts (Users module). |
| isAnnouncementFeatureOn | Boolean | false | The vendor has the Announcements module, and their website shows announcements. |
| isBannerFeatureOn | Boolean | false | The vendor has the Banners module (image banners; video banners also need `CompanyMaster.isVideoUploadAllowedInBanner`), and their website shows banners. |

---

## WebsiteMaster
Platform-wide switches. **One document for the whole platform, no vendorId.** Managed directly in MongoDB by the platform owner. A feature OFF here is OFF for every vendor. Cached in Redis (`website-master`).

| Field | Type | Req | Default | Meaning |
|---|---|---|---|---|
| *(feature flags)* | Boolean | | false | See *Feature flags* above. |
| mainImageService / mainVideoService / mainFileService | String `cloudinary \| aws \| r2 \| imagekit \| local` | | null | The platform's own storage provider **for that media type**; its account comes from `.env`. Used for a vendor whose `CompanyMaster.<type>Service` is null, and for **every** vendor while `enforceMain<Type>Service` is true. null + vendor has none = uploads of that type are refused. |
| enforceMainImageService / enforceMainVideoService / enforceMainFileService | Boolean | | false | true = every vendor's uploads of that type go to `main<Type>Service` (platform account), whatever their `<type>Service` says. |
| maxImageSizeMB | Number (0.1-100) | | 20 | Largest image any vendor may upload, in MB. A module's own limit in CompanyMaster (e.g. `sizeOfImageUploadAllowedInCompanyLogo`) can only be lower. Protects the server's RAM (each image is held in memory while it is optimised). |
| maxVideoSizeMB | Number (0.1-2048) | | 200 | Largest video any vendor may upload, in MB. Videos are streamed to a temporary file, so this protects the server's disk (at most 5 disk uploads at once). |
| maxFileSizeMB | Number (0.1-500) | | 25 | Largest file (document) any vendor may upload, in MB. Same as videos. |
| imageFormatAllowed | [String `jpg \| jpeg \| png \| webp \| gif \| avif`] (unique) | | [] | Image formats every vendor may upload, in every module. Empty = all of them. SVG is never allowed. jpg and jpeg count as one. |
| videoFormatAllowed | [String `mp4 \| webm`] (unique) | | [] | Video formats every vendor may upload. Empty = both. Videos are stored as uploaded (never converted). |
| fileFormatAllowed | [String `pdf \| docx \| xlsx \| pptx \| doc \| xls \| ppt \| csv \| txt`] (unique) | | [] | File formats every vendor may upload. Empty = all of them. Nothing that can run code (html, svg, js, exe, macro-enabled Office files) is ever allowed. |
| numberOfCharsAllowedInTitle | Number (whole, 1-10000) | | 300 | Longest announcement title, for every vendor. Counted as visible characters: an emoji counts as 1. |
| numberOfCharsAllowedInContent | Number (whole, 1-10000) | | 300 | Longest announcement content, for every vendor. Counted on the visible text: HTML tags are not counted, an emoji counts as 1. |
| numberOfCharsAllowedInBannerTitle | Number (whole, 1-10000) | | 300 | Longest banner title, for every vendor. An emoji counts as 1. |
| *(auditFields)* | | | | See above. Status must be A for any feature to be on. |

## CompanyMaster
What one vendor has paid for. **One non-deleted document per vendor.** Managed directly in MongoDB by the platform owner. Cached in Redis (`company-master:<vendorId>`).

| Field | Type | Req | Default | Meaning |
|---|---|---|---|---|
| vendorId | ObjectId | ✔ | — | The vendor these entitlements belong to. |
| *(feature flags)* | Boolean | | false | See *Feature flags* above. ON = the vendor has this feature (if it is also ON in WebsiteMaster). |
| imageService / videoService / fileService | String `cloudinary \| aws \| r2 \| imagekit \| local` | | null | Where this vendor's uploads of that type are stored, in the **vendor's own account** (`storageCredentials`). Each type may use a different provider (e.g. images on S3, videos on Cloudinary, files on R2). null = use `WebsiteMaster.main<Type>Service`. Ignored while `WebsiteMaster.enforceMain<Type>Service` is true. |
| sizeOfImageUploadAllowedInCompanyLogo | Number (min 0.1) | | null | Largest company logo image this vendor may upload, in MB. null = up to `WebsiteMaster.maxImageSizeMB`, and never above it. A module's size field is named by `sizeField` in its entry in `constants/mediaConstants.js`; add one such field per module that needs its own limit. |
| sizeOfImageUploadAllowedInBanner | Number (min 0.1) | | null | Largest banner image this vendor may upload, in MB. null = up to `WebsiteMaster.maxImageSizeMB`, and never above it. |
| sizeOfVideoUploadAllowedInBanner | Number (min 0.1) | | null | Largest banner video this vendor may upload, in MB. null = up to `WebsiteMaster.maxVideoSizeMB`, and never above it. |
| sizeOfImageUploadAllowedInPageContent | Number (min 0.1) | | null | Largest page content image (Hero background, Card image; module `pageContentImage`) this vendor may upload, in MB. null = up to `WebsiteMaster.maxImageSizeMB`, and never above it. |
| numberOfAnnouncementsAllowed | Number (whole, 0-10000) | | 5 | How many announcements the vendor may have. Visible and hidden ones count; deleted ones don't. At the limit, creating another returns 409. |
| numberOfBannersAllowed | Number (whole, 0-10000) | | 5 | How many banners the vendor may have, image and video together. Visible and hidden ones count (also video banners hidden because video is off); deleted ones don't. At the limit, creating another returns 409. |
| isVideoUploadAllowedInBanner | Boolean | | false | true = a banner may show a video instead of an image (the `bannerVideo` media module's `enabledField`). Turned off later = the vendor's video banners are not shown on the website; the admin panel shows them as inactive and they can only be deleted. |
| numberOfVideosAllowedInBanner | Number (whole, 0-10000) | | 1 | How many banners may be video banners (counted like `numberOfBannersAllowed`). Checked when a banner video is uploaded and when a banner is saved (409). Only used while `isVideoUploadAllowedInBanner` is true. |
| storageCredentials | Object `{ cloudinary, aws, r2, imagekit }` | | — | The vendor's own provider accounts, shared by images, videos and files. Secret fields are encrypted (`CREDENTIALS_ENCRYPTION_KEY`). `select: false` and removed from JSON, so it is never cached in Redis or sent anywhere. Written only with `npm run storage-credentials`. Fields (* = encrypted): cloudinary = cloudName, apiKey*, apiSecret* / aws = accessKeyId*, secretAccessKey*, region, bucket / r2 = accountId, accessKeyId*, secretAccessKey*, bucket, publicUrl, endpoint (optional) / imagekit = urlEndpoint, privateKey*. |
| *(auditFields)* | | | | Status must be A, otherwise the vendor's whole website returns 403 "This website is currently unavailable". |

## CompanySettings
Set by the vendor in the admin panel: company details and how their landing page looks. **One non-deleted document per vendor.** Cached in Redis (`company-settings:<vendorId>`), available on every request as `req.companySettingsData`.

| Field | Type | Req | Default | Meaning |
|---|---|---|---|---|
| vendorId | ObjectId | ✔ | — | The vendor these settings belong to. |
| companyName | String (trim, max 150) | ✔ | — | Company name shown on the landing page. |
| showAnnouncements | Boolean | | true | The vendor's own switch: false = the website shows no announcements (`GET /api/announcements/public` returns an empty list), even with the feature on. A missing settings document counts as true. |
| showBanners | Boolean | | true | The vendor's own switch: false = the website shows no banners (`GET /api/banners/public` returns an empty list), even with the feature on. A missing settings document counts as true. |
| companyLogo | ObjectId -> MediaAsset | | null | The logo: an active MediaAsset image of module `companyLogo`, uploaded with `POST /api/media/image/companyLogo`. Reads replace it with `{ _id, url, width, height }` (null if the image is gone). Changing it deletes the previous logo image; deleting the image sets this back to null. Shown by the website's Navbar, Sidebar and Footer. |
| phone | String (trim, max 16: digits with an optional leading +, 7-15 digits) | | null | Contact phone, shown by the Footer and Contact details components (a `tel:` link). null = not shown. |
| email | String (trim, lowercase, max 254, email) | | null | Contact email (a `mailto:` link). null = not shown. |
| whatsapp | String (same format as phone) | | null | WhatsApp number; the website links it to `https://wa.me/<digits>`. null = not shown. |
| address | String (trim, max 300) | | null | Postal address, line breaks kept. null = not shown. |
| openingHours | String (trim, max 200) | | null | Free text, e.g. "Mon-Sat 9:00-18:00". null = not shown. |
| copyrightText | String (trim, max 150) | | null | The footer's copyright line. null = "© <year> <companyName>". |
| socialLinks | Object `{ facebook, instagram, x, linkedin, youtube }` (each an https URL, max 300, or null) | | {} | The vendor's social pages, shown as icons in the footer. Keys = `SOCIAL_NETWORKS` (`constants/companySettingsConstants.js`). Replaced as a whole on update. |
| *(auditFields)* | | | | Status must be A for the public landing page to show the settings (`GET /api/company-settings/public` returns 404 otherwise; `GET /api/site/public` returns `companySettings: null`). |

Public fields (`GET /api/company-settings/public`, `GET /api/site/public`): companyName, companyLogo, phone, email, whatsapp, address, openingHours, copyrightText, socialLinks. The display switches and audit fields stay admin-only.

## LayoutMaster
How one vendor's website looks: theme, the shell shown on every page, the pages and the link menus. **Set by the platform owner only, with `npm run apply-layout`** (`scripts/applyLayout.js`; file format in `Backend/layouts/README.md`), which checks the whole layout first (`utils/layoutValidator.js`). No routes write it. **One non-deleted document per vendor** (unique partial index `vendorId_1_layout_unique`). Cached in Redis (`layout-master:<vendorId>`, 1 hour; apply-layout clears it). No active layout = the website shows "Coming soon".

| Field | Type | Req | Default | Meaning |
|---|---|---|---|---|
| vendorId | ObjectId | ✔ | — | The vendor this layout belongs to. |
| schemaVersion | Number | ✔ | 3 | Version of this structure (`LAYOUT_SCHEMA_VERSION`). Bumped when old layouts must be migrated (re-applied). 2 = component designs and complete props; 3 = animations. |
| template | String (max 50) | | null | The template the layout file extended (`Backend/layouts/templates/<name>.json`). For reference only. |
| theme.colors | Object (Mixed): colour name -> hex | ✔ | — | Every theme colour: `primary` (buttons, links), `onPrimary` (text on primary), `background` (page), `surface` (cards, navbar, sidebar, footer), `text`, `textMuted`, `heading`, `border` — plus up to 10 extra named colours (e.g. `accent1`) for nodes to use. Missing ones are filled from `DEFAULT_THEME` by apply-layout. |
| theme.animation | Object `{ entrance, hover, speed, pageTransition }` | ✔ | `DEFAULT_ANIMATION` | The website's animations (`constants/animationConstants.js`): `entrance` (`ENTRANCE_ANIMATIONS`) and `hover` (`HOVER_EFFECTS`) are what components without their own get (entrance: `ENTRANCE_DEFAULT_COMPONENTS`; hover: `HOVER_DEFAULT_COMPONENTS`) - already applied to the nodes by apply-layout; `speed` (`fast`, `normal`, `slow`); `pageTransition` (`none`, `fade`, `fadeUp`) is used by the website when the page changes. Set only by the platform owner. |
| theme.fonts.heading / theme.fonts.body | String (one of `FONT_FAMILIES`) | ✔ | — | Fonts of headings / everything else, loaded from Google Fonts by the website. |
| shell | Object (Mixed): a node tree | ✔ | — | Shown on every page (Navbar, Sidebar, Footer...). Contains exactly one `outlet` node: where the current page's tree is shown. |
| pages | [Page] (1-20) | ✔ | [] | The website's pages, in the file's order. One must have the path `/`. |
| pages[].key | String (`/^[a-z][a-zA-Z0-9]{0,29}$/`) | ✔ | — | Name of the page in layout files (e.g. `about`). Unique. |
| pages[].path | String (`/`, `/about`, `/services/web-design`) | ✔ | — | URL of the page. Unique. Any other URL shows "Page not found" inside the shell. |
| pages[].title | String (max 70) | ✔ | — | Browser tab / search result title ("title &#124; companyName"). |
| pages[].description | String (max 160) | | '' | Search result description (`<meta name="description">`). |
| pages[].hideShell | [String] (shell node ids, unique) | | [] | Shell nodes not shown on this page (e.g. `sidebar` on the contact page). |
| pages[].tree | Object (Mixed): a node tree | ✔ | — | The page's own content. |
| navigation.navbar / .sidebar / .footer | [{ label (max 40), href (max 500), newTab }] (max 15 each) | | [] | Link menus of the Navbar, Sidebar and Footer. `href` = a page / section of this layout (`/about`, `/about#team`, `#team` — checked to exist) or an `https:`, `http:`, `mailto:`, `tel:` address. |
| *(auditFields)* | | | | Status A = shown. I = the website shows "Coming soon". |

**Node** (inside `shell` and `pages[].tree`; at most 300 nodes in all, 8 levels deep, 24 children per row / column):

| Field | Applies to | Meaning |
|---|---|---|
| id | every node | `/^[a-zA-Z][a-zA-Z0-9_-]{0,49}$/`, **unique across the shell and every page**. The element's HTML id (links `#id` scroll to it) and the key of its PageContent. |
| type | every node | `row` (children side by side, stacked on phones), `column` (one below another), `grid` (`columns` columns from tablets up, one on phones), `component`, `outlet` (shell only, exactly once). |
| component | component | `Navbar`, `Sidebar`, `Hero`, `Card`, `Footer`, `ContactDetails`, `BannerSlider`, `AnnouncementBar` (`LAYOUT_COMPONENTS`). Sidebar, Hero and Card have vendor content (PageContent). |
| props | component | The component's box, **always complete** (apply-layout fills in `COMPONENT_PROP_DEFAULTS`, then the design's props, then the node's own): `padding`, `border`, `shadow`, `rounded` (Navbar, Sidebar, Hero, Card, Footer, ContactDetails), `contained` (Navbar, Footer), `sticky` (Navbar, Sidebar), `height` (Hero: `sm`, `md`, `lg`, `screen`), `onScroll` (Navbar: `none`, `shrink`, `shadow`), `transition` / `interval` (BannerSlider: `slide`, `fade`, `zoom` / 3-15 seconds), `mode` (AnnouncementBar: `rotate`, `scroll`). |
| design | component | The layout inside the component, **always a complete tree** (apply-layout resolves the node's own tree, a named design, the layout's default design for the component, or the built-in one; `componentDesignConstants.js`). Nodes: containers `row` / `column` / `grid` (same options as below, no id) and `{ type: "part", part, ...options }`, each part at most once. Parts per component: `COMPONENT_PARTS`. Max 40 nodes, 5 levels. Not on BannerSlider / AnnouncementBar. |
| children | row, column | 1-24 nodes. |
| gap | row, column, grid | Space between children: `none`, `sm`, `md` (default), `lg`, `xl`. |
| padding | row, column, grid | Space inside, around the children: `none` (default), `sm`, `md`, `lg`. |
| contained | row, column, grid | true = the children stay within a centred maximum width on wide screens. |
| align / justify | row, column, grid | Children across (`start`, `center`, `end`, `stretch`) / along (`start`, `center`, `end`, `between`; not grids). |
| border | row, column, grid | `none`, `top`, `bottom`, `all`. |
| stack | row | false = stays side by side on phones (default: stacks). |
| columns | grid | 1-6, required. |
| hideOn | any node | `mobile` or `desktop`: not shown there. |
| animate | any node but the outlet; design parts and containers too | Entrance animation, **resolved by apply-layout**: `{ type, speed, delay (ms), stagger? }`, left out = none. A component of `ENTRANCE_DEFAULT_COMPONENTS` without its own gets the theme's. `stagger` (containers): the children start one after another (`type` may then be `none`). |
| hover | component | Hover effect (`lift`, `grow`, `glow`, `zoomImage`), resolved like `animate` (Cards take the theme's); left out = none. |
| size | a child of a row | Width in the row: a share 1-12 (2 = twice as wide as 1) or a percentage (`"25%"`). Default: an equal share. Ignored on phones (rows stack). |
| colors | any node | Colour overrides for the node and its children: `{ <theme colour>: <hex> or <another theme colour name> }`, e.g. `{ "surface": "accent1" }`. |

## PageContent
The vendor's content for one section (layout node) of their website, entered in the **Page Content** admin module. **One non-deleted document per node** (unique partial index `{ vendorId, nodeId }`). The website receives the active content of the nodes in its layout with `GET /api/site/public` (cached together: `page-content-public:<vendorId>`, cleared on every save / delete and when one of its images is replaced). A section without content is not shown on the website.

| Field | Type | Req | Idx | Default | Meaning |
|---|---|---|---|---|---|
| vendorId | ObjectId | ✔ | ✔ | — | Vendor that owns the content. |
| nodeId | String (max 50) | ✔ | ✔ (unique with vendorId, non-deleted) | — | The LayoutMaster node it belongs to. Content of a node no longer in the layout is kept but not shown (apply-layout lists it). |
| component | String `Sidebar`, `Hero`, `Card` | ✔ | | — | The node's component when saved. Content saved for another component (the layout changed) counts as empty. |
| data | Object (Mixed) | ✔ | | — | Per component (`pageContentValidations.js`; plain text only). The node's design decides which fields the vendor is asked for (a field whose part isn't in the design isn't; the Hero image always is - it is the background when not placed) and which are required (Hero heading / Card title when shown); at least one shown field must be filled in (checked in `pageContentService`). A node whose design shows none of its fields isn't listed in Page Content. **Hero** `{ heading (max 120), subheading (max 300), image, buttons: [{ label (max 40), href, newTab }] (max 2) }`; **Card** `{ title (max 80), description (max 400), image, button: { label, href, newTab } or null }`; **Sidebar** `{ text (max 500) }`. `image` = id of an active MediaAsset of module `pageContentImage`, or null. `href` as in LayoutMaster navigation; a page / section link must exist in the layout. |
| mediaIds | [ObjectId] | | ✔ (with vendorId, non-deleted) | [] | Every image id inside `data`, so "is this image in use?" is one indexed query. An image in use can't be deleted on its own (409). Images a save stops using, and images of removed content, are deleted. |
| *(auditFields)* | | | | | Only A and D. Removing content = soft delete. |

## MediaAsset
One uploaded image, video or file. Not cached. Stored under `<encoded vendorId>/<images|videos|files>/<module folder>/<random name>.<format>`, so the raw vendorId and the original file name never appear in a URL.
- **Images** are optimised before they are stored: auto-rotated, metadata (EXIF/GPS) removed, shrunk to fit 2560x2560, saved as WebP (animated GIFs stay animated).
- **Videos and files** are stored exactly as uploaded. Cloudinary video URLs include `f_auto,q_auto` (Cloudinary picks the best format per browser).
- **Files** on S3/R2 are served with `Content-Disposition: inline; filename=<originalName>`, so a download is saved under the original name. On Cloudinary, ImageKit and local storage a download keeps the random name.

| Field | Type | Req | Idx | Default | Meaning |
|---|---|---|---|---|---|
| vendorId | ObjectId | ✔ | ✔ | — | Vendor that owns the upload. |
| mediaType | String `image \| video \| file` | ✔ | ✔ (compound) | — | What it is. Decides the provider, limits and processing. |
| module | String (a module key of its media type: image `companyLogo`, `bannerImage`, `pageContentImage`; video `bannerVideo`) | ✔ | ✔ (compound) | — | Which part of the app it belongs to. Decides the permissions and limits. Must belong to `mediaType`. |
| provider | String `cloudinary \| aws \| r2 \| imagekit \| local` | ✔ | | — | Provider holding the file. |
| storageAccount | String | ✔ | | — | Which account of that provider holds it, without secrets: `cloudinary:<cloudName>`, `aws:<region>:<bucket>`, `r2:<accountId>:<bucket>`, `imagekit:<urlEndpoint>` or `local`. Deletes use the account that matches; if none matches any more, the file is left in storage (logged). |
| url | String | ✔ | | — | Public URL. |
| key | String | ✔ | | — | What the provider needs to delete the file: Cloudinary public_id, S3/R2 object key, ImageKit fileId, or the path under the local folder. |
| originalName | String (max 255, no path) | | | null | File name on the uploader's device. Public for files (it is the download name); admin panel only for images and videos. |
| mimeType | String | ✔ | | — | Content-Type of the stored file (`image/webp`, `video/mp4`, `application/pdf`...). |
| format | String | ✔ | | — | Extension of the stored file (`webp`, `mp4`, `pdf`...). |
| size | Number (bytes) | ✔ | | — | Size of the stored file. |
| width / height | Number | | | null | Images only: pixels of the stored file (one frame for an animation). null for videos and files. |
| originalSize | Number (bytes) | | | null | Size as uploaded (images: before optimisation; videos/files: same as size). |
| *(auditFields)* | | | | | Only A (active) and D (deleted). Deleting removes the file from storage first, then sets status D. |

Index: `{ vendorId, mediaType, module, status, createdAt: -1 }` (list a module's uploads).

## Announcement
A message shown on the vendor's website (e.g. "Diwali sale starts today 🎉"). Visitors see every **live** announcement, ordered by `precedence`. Live = status A, `startDate` empty or passed, and `endDate` empty or not reached — except the default, which ignores its `endDate`. The list visitors see is cached (`announcements-public:<vendorId>`) and cleared on every change.

| Field | Type | Req | Idx | Default | Meaning |
|---|---|---|---|---|---|
| vendorId | ObjectId | ✔ | ✔ (compound) | — | Vendor that owns the announcement. |
| title | String (trim, max 4000 stored) | ✔ | | — | Plain-text title; may contain emojis. Allowed length: `WebsiteMaster.numberOfCharsAllowedInTitle` (visible characters). |
| content | String (HTML, max 100000 stored) | ✔ | | — | Rich text, sanitized on save (`utils/richText.js`: paragraphs, headings, bold/italic/underline, lists, tables, links with http/https/mailto/tel only; scripts, styles and event handlers are removed). Must have visible text. Allowed length: `WebsiteMaster.numberOfCharsAllowedInContent`, counted on the visible text. |
| startDate | Date | | | null | When it starts showing. null = straight away. Entered in IST in the admin panel, stored as UTC. Respected by the default too. |
| endDate | Date | | | null | When it stops showing. null = never. Must be in the future and after `startDate` when set. Ignored for the default. |
| isDefault | Boolean | | ✔ (partial unique) | false | The vendor's default announcement: at most one non-deleted per vendor. The first one created is always the default. Making another the default unsets the old one. It can't be deleted while others exist until a new default is chosen (`DELETE ?newDefaultId=`); when it is the only one it can be deleted, and the next one created becomes the default. Hiding it (status I) keeps it the default. |
| precedence | Number (whole, min 1) | ✔ | ✔ (compound) | last + 1 | Display order, 1 = first. Kept contiguous (1..n) over the visible and hidden announcements: inserting or moving to a taken number shifts the others by one, and deleting closes the gap. A number past the end becomes the next free one. |
| *(auditFields)* | | | | | A = visible, I = hidden (keeps its precedence and counts towards `numberOfAnnouncementsAllowed`), D = deleted. |

Indexes: `{ vendorId, status, precedence }` (list, public list, precedence shifts); unique `{ vendorId }` named `vendorId_1_isDefault_unique` with `partialFilterExpression: { isDefault: true, status: { $in: ['A', 'I'] } }` (one default per vendor).

## Banner
An image or video shown on the vendor's website (Banners module). Same rules as Announcement for the default, the schedule and the precedence. Visitors see every **live** banner, ordered by `precedence`: status A, started, not ended (the default ignores its `endDate`), and not a video banner while `CompanyMaster.isVideoUploadAllowedInBanner` is false. The list visitors see is cached (`banners-public:<vendorId>`) and cleared on every change.

The file is uploaded first (`POST /api/media/image/bannerImage` or `/api/media/video/bannerVideo`, BANNERS create permission), then the banner is saved with its id. If the banner is refused, that upload is deleted. Uploads no banner uses (the browser was closed between the two steps) are deleted after 1 hour, a few at a time, when a banner is saved. An upload a banner uses can't be deleted through `/api/media` (409).

| Field | Type | Req | Idx | Default | Meaning |
|---|---|---|---|---|---|
| vendorId | ObjectId | ✔ | ✔ (compound) | — | Vendor that owns the banner. |
| title | String (trim, max 4000 stored) | ✔ | | — | Plain-text title; may contain emojis. Allowed length: `WebsiteMaster.numberOfCharsAllowedInBannerTitle`. |
| mediaType | String `image \| video` | ✔ | ✔ (compound) | — | What the banner shows. `video` needs `CompanyMaster.isVideoUploadAllowedInBanner` and counts towards `numberOfVideosAllowedInBanner`. |
| media | ObjectId -> MediaAsset | ✔ | ✔ (compound) | — | The upload: an active MediaAsset of module `bannerImage` (image) or `bannerVideo` (video), used by this banner only. Reads replace it with `{ _id, url, width, height, format, size }`. A new file of the same type is swapped in place (`PUT /api/media/...`, same id); a new upload (or the other type) replaces this id and the old upload is deleted. Deleting the banner deletes its upload. |
| startDate | Date | | | null | When it starts showing. null = straight away. Entered in IST, stored as UTC. Respected by the default too. |
| endDate | Date | | | null | When it stops showing. null = never. Must be in the future and after `startDate`. Ignored for the default. |
| isDefault | Boolean | | ✔ (partial unique) | false | The vendor's default banner: at most one non-deleted per vendor. A banner created while the vendor has no default becomes it. Making another the default unsets the old one. Deleting it needs `?newDefaultId=` while another banner can take its place (video banners can't while video is off); otherwise the vendor has no default until one is created or chosen. |
| precedence | Number (whole, min 1) | ✔ | ✔ (compound) | last + 1 | Display order, 1 = first, kept contiguous like Announcement. |
| *(auditFields)* | | | | | A = visible, I = hidden, D = deleted. While video is off, a video banner is treated as inactive whatever its status: it can't be edited, shown, ordered or made the default, only deleted. |

Indexes: `{ vendorId, status, precedence }` (lists, plan count, precedence shifts); `{ vendorId, mediaType, status }` (video count); `{ vendorId, media }` (is an upload in use); unique `{ vendorId }` named `vendorId_1_isDefault_unique` with `partialFilterExpression: { isDefault: true, status: { $in: ['A', 'I'] } }`.

---

## Vendor
A tenant of the platform. **No vendorId: its `_id` is the vendorId** used everywhere else. Managed directly in MongoDB. Cached by domain (`vendor-domain:<domain>`).

| Field | Type | Req | Idx | Default | Meaning |
|---|---|---|---|---|---|
| name | String (trim, max 150) | ✔ | | — | Vendor / business name (internal). |
| domains | [String] (lowercase) | | ✔ unique | [] | Domains that open this vendor's website. Normalized (no scheme, port or `www.`). A domain can belong to only one vendor. |
| releasedDomains | [String] | | | [] | Domains the vendor used to have. When deleting a vendor in the DB, move its `domains` here (and empty `domains`) so they can be given to another vendor and are kept for reference. |
| *(auditFields)* | | | | | Status I = website returns 403 "currently unavailable"; D = domain not found (404). |

## User
Every account on a vendor's website. Email and phone are unique per vendor among non-deleted accounts.

| Field | Type | Req | Idx | Default | Meaning |
|---|---|---|---|---|---|
| vendorId | ObjectId | ✔ | ✔ | — | Website the account belongs to. |
| role | String `vendor \| user` | ✔ | ✔ | `user` | `vendor` = admin-panel account; `user` = website visitor. |
| isOwner | Boolean | | | false | Only for `vendor`: true = the vendor's owner (full access, created with `npm run create-owner`); false = staff account. |
| roleId | ObjectId → RoleMaster | | ✔ | null | Staff accounts only: the role deciding which modules/actions they can use. |
| name | String (trim, max 100) | ✔ | | — | Person's name. |
| email | String (lowercase, max 254) | ✔ | | — | Login email. Unique per vendor. |
| phone | String | | | null | Phone number; can also be used to log in. Unique per vendor when set. |
| password | String (bcrypt hash) | ✔ | | — | Password hash. Never returned by queries (`select: false`). |
| passwordChangedAt | Date | | | null | Sessions issued before this time are rejected. |
| lastLoginAt | Date | | | null | Last login or session renewal (renewals write at most once an hour). |
| *(auditFields)* | | | | | Status I = account blocked (403); D = account deleted. |

## RoleMaster
A role a vendor creates for its staff accounts (e.g. "Only-view"). Name is unique per vendor, ignoring case. Cached (`role:<vendorId>:<roleId>`).

| Field | Type | Req | Default | Meaning |
|---|---|---|---|---|
| vendorId | ObjectId | ✔ | — | Vendor that owns the role. |
| name | String (trim, max 100) | ✔ | — | Role name as typed. |
| nameKey | String (lowercase) | ✔ | — | Lowercased name, used for the case-insensitive unique check. |
| description | String (max 500) | | null | What the role is for. |
| permissions | [{ module, view, create, update, delete }] | | [] | Rights per admin module. `module` is a code from `constants/moduleConstants.js`; each action is a Boolean (default false). A module not listed = no access. |
| *(auditFields)* | | | | Status I = users with this role lose all access until it is re-activated. |

## RefreshToken
One login session. Only the SHA-256 hash of the token is stored. Deleted automatically by MongoDB when `expiresAt` passes.

| Field | Type | Req | Idx | Default | Meaning |
|---|---|---|---|---|---|
| vendorId | ObjectId | ✔ | ✔ | — | Website the session belongs to. |
| userId | ObjectId → User | ✔ | ✔ | — | Logged-in account. |
| tokenHash | String | ✔ | ✔ | — | Hash of the current refresh token. |
| previousTokenHash | String | | ✔ | null | Hash of the token just rotated away from, accepted for a short grace window (two tabs refreshing at once). |
| previousTokenExpiresAt | Date | | | null | End of that grace window. |
| rotatedAt | Date | | | null | When the token was last rotated. |
| userAgent | String | | | null | Browser/device of the session. |
| ip | String | | | null | IP the session was created/renewed from. |
| lastUsedAt | Date | | | now | Last time the session was refreshed. |
| expiresAt | Date | ✔ | TTL | — | Session end; MongoDB deletes the document at this time. |

## PasswordResetOtp
A forgot-password code. Only its SHA-256 hash is stored; one live OTP per user. Deleted automatically when it expires.

| Field | Type | Req | Idx | Default | Meaning |
|---|---|---|---|---|---|
| vendorId | ObjectId | ✔ | ✔ | — | Website of the account. |
| userId | ObjectId → User | ✔ | ✔ | — | Account resetting its password. |
| otpHash | String | ✔ | | — | Hash of the 6-digit code. |
| attempts | Number | | | 0 | Wrong guesses so far (max 5, then the code is void). |
| expiresAt | Date | ✔ | TTL | — | Code expiry (10 minutes); MongoDB deletes the document at this time. |

---

## ErrorLog
Every exception the backend catches. Written only by `utils/logger.js`. Read directly in the database (no API). Deleted automatically by MongoDB `LOG_RETENTION_DAYS` days (default 90) after `createdAt` (TTL index). Uses the request snapshot fields below plus:

| Field | Type | Default | Meaning |
|---|---|---|---|
| severity | `ERROR \| WARNING` | ERROR | ERROR = the request failed (user saw the Error page); WARNING = something failed but the request carried on. |
| errorName | String | null | Error class name, e.g. `MongoServerError`. |
| errorMessage | String | null | Error message. |
| errorCode | Mixed | null | Error code, e.g. `11000` for a duplicate key. |
| stack | String | null | Stack trace. |

## AccessDenied
Every request refused with 403. Written only by `utils/logger.js` (`logAccessDenied`). Deleted automatically after `LOG_RETENTION_DAYS` days, like ErrorLog. Uses the request snapshot fields below only.

### Request snapshot fields (`models/common/requestSnapshotFields.js`)
Shared by ErrorLog and AccessDenied.

| Field | Type | Default | Meaning |
|---|---|---|---|
| vendorId | ObjectId (optional) | null | Vendor of the request; null for background jobs and process crashes. |
| message | String (req) | — | What happened, as written by the code. |
| environment | String | development | `NODE_ENV` at the time. |
| server.hostname / server.pid | String / Number | null | Machine and process that logged it. |
| requestId | String (idx) | null | Same as the `X-Request-Id` header and the reference shown on the Error / Access Denied page. |
| request.method / url / routePath / hostname / ip / userAgent | String | null | The HTTP request. `routePath` is the matched pattern, e.g. `/api/roles/:roleId`. |
| request.headers / params / query / body | Mixed | null | Request data with passwords, tokens and cookies redacted. |
| user.userId / role / isOwner / roleId | | null | Logged-in user, if any. |
| elapsedMs | Number | null | Milliseconds from the start of the request to the log. |
| additionalData | Mixed | null | Extra data from the call site, e.g. `{ reason, feature }`. |
| resolutionStatus | `NEW \| ACKNOWLEDGED \| RESOLVED \| IGNORED` (idx) | NEW | Triage state, edited by the developer in the DB. |
| resolutionNotes | String | null | Developer notes while triaging. |
