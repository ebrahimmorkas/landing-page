# Feature Matrix

Which switches must be ON — in **WebsiteMaster**, **CompanyMaster** and **CompanySettings** — for each feature to work. **Keep this file in sync**: every new feature, flag, module or display setting must be added here in the same change.

## Always required (for anything on a vendor's website to work)

| Where | What must be true |
|---|---|
| Vendor | Exists, `status: 'A'`, and the request's domain is in `domains`. |
| CompanyMaster | A document exists for the vendor with `status: 'A'`. Otherwise every route returns 403 "This website is currently unavailable". |
| WebsiteMaster | A document exists with `status: 'A'` — otherwise every feature flag counts as OFF. |

A feature flag is ON only when it is `true` in **both** WebsiteMaster and the vendor's CompanyMaster (both `status: 'A'`). Turning it off in WebsiteMaster turns it off for every vendor.

## Features

| Feature | WebsiteMaster | CompanyMaster | CompanySettings | Also needed | Where it is checked |
|---|---|---|---|---|---|
| Landing page shows company name / logo | — | — | Document exists, `status: 'A'`, `companyName` set | — | `companySettingsService.getPublicCompanySettings` (404 otherwise) |
| Website shows the vendor's layout (`GET /api/site/public`: layout, company details, section content in one request) | — | — | Optional: company name, logo and contact details come from it (`status: 'A'`) | A LayoutMaster with `status: 'A'`, saved with `npm run apply-layout`. None / inactive = "Coming soon" page | `siteService.getPublicSite` |
| Website shows contact details (Footer, Contact details component) | — | — | `status: 'A'` and the fields filled in (phone, email, whatsapp, address, openingHours, socialLinks...) | The layout uses Footer / ContactDetails | Frontend `src/site/components` |
| Website shows a Hero / Card / Sidebar text | — | — | — | The layout has the node and the vendor saved its content (Page Content module). Empty = not shown | `pageContentService.getPublicContentForLayout` |
| Website shows banners / announcements in the layout | As the "Website shows banners / announcements" rows | As those rows | As those rows | The layout uses BannerSlider / AnnouncementBar | Their `/public` routes |
| Vendor owner / staff log in to the admin panel | — | — | — | Account `status: 'A'` | Always available |
| Website visitors register / log in / reset password | `isLoginFeatureOn: true` | `isLoginFeatureOn: true` | — | Account `status: 'A'` | `authService.canRoleLogIn`, `passwordResetService` |
| Company Settings module (admin panel) | — | — | — | Owner, or staff role with the right action on `COMPANY_SETTINGS` (view = see + `/summary`; create = first save; update = later saves). Logo upload: create (upload) on `COMPANY_SETTINGS` | `checkPermission` |
| Page Content module (admin panel: fill in the layout's Hero / Card / Sidebar sections) | — | — | — | Always provided (no flag). Owner, or staff role on `PAGE_CONTENT`: view = list / open; **update** = save (new or changed content - sections come from the layout, so there is no create); delete = remove content. Image upload (`pageContentImage`): **create** on `PAGE_CONTENT`, so a staff role that edits images needs view + create + update. Images limited by `maxImageSizeMB` / `imageFormatAllowed` and `CompanyMaster.sizeOfImageUploadAllowedInPageContent` | `checkPermission`; links and images checked in `pageContentService` |
| Role Master module (create roles) | `isRoleMasterFeatureOn: true` | `isRoleMasterFeatureOn: true` | — | Owner, or staff role with the right action on `ROLE_MASTER` | `requireFeature` on `/api/roles` |
| Users module (create staff accounts) | `isRoleMasterFeatureOn: true` | `isRoleMasterFeatureOn: true` | — | Owner, or staff role with the right action on `USERS` | `requireFeature` on `/api/users` |
| Landing page shows images / videos / files (`GET /api/media/<image\|video\|file>?module=`, `GET /api/media/<type>/:mediaId`) | — | — | — | Status A. Public, no login; a logged-in admin-panel user also gets originalName, sizes and date | Always available |
| Upload / replace / delete an image, video or file (`/api/media/<type>/:module`) | A provider must be in use **for that type**: `main<Type>Service` (always used when `enforceMain<Type>Service: true`) with its account in `.env`. `max<Type>SizeMB` caps every vendor; `<type>FormatAllowed` sets the formats for every vendor (empty = all) | `<type>Service` set + the vendor's own account saved (`npm run storage-credentials`), or null to use `main<Type>Service`. Size per module: the module's `sizeField` (e.g. `sizeOfImageUploadAllowedInCompanyLogo`), empty = the platform maximum. No upload count limit: a module that needs one checks its own field | — | The module must be listed in `IMAGE_MODULES` / `VIDEO_MODULES` / `FILE_MODULES` (files have none yet). Owner, or staff role with **create** (upload) / **update** (replace) / **delete** on the module's admin module (`companyLogo` -> `COMPANY_SETTINGS`, `bannerImage` / `bannerVideo` -> `BANNERS`, `pageContentImage` -> `PAGE_CONTENT`), plus that module's feature flag. A module with an `enabledField` also needs that CompanyMaster Boolean true (`bannerVideo` -> `isVideoUploadAllowedInBanner`). No separate media permission. An upload still used by a banner or by page content can't be deleted (409) | `checkMediaPermission`, `checkMediaModuleAccess`, `mediaService`, `storageCredentialsService.resolveUploadTarget` |
| Company logo | As for image upload | As for image upload | `companyLogo` = id of an active `companyLogo` image | Company Settings permission to save it | `companySettingsService.checkLogo` |
| Announcements module (admin panel: create, edit, order, hide, default, delete) | `isAnnouncementFeatureOn: true`. Limits: `numberOfCharsAllowedInTitle`, `numberOfCharsAllowedInContent` | `isAnnouncementFeatureOn: true`. Limit: `numberOfAnnouncementsAllowed` (creating at the limit = 409) | — | Owner, or staff role with the right action on `ANNOUNCEMENTS` (view = list; create; update = edit, order, hide/show, make default; delete) | `requireFeature` on `/api/announcements`; limits in `announcementService` |
| Website shows announcements (`GET /api/announcements/public`) | `isAnnouncementFeatureOn: true` | `isAnnouncementFeatureOn: true` | `showAnnouncements: true` (or no settings document) | Only live ones: status A, started, not ended (the default ignores its end date). Public, no login. Returns an empty list (not 403) when any switch is off, without querying the database | `announcementService.getPublicAnnouncements` |
| Banners module (admin panel: create, edit, order, hide, default, delete) — image banners | `isBannerFeatureOn: true`. Limit: `numberOfCharsAllowedInBannerTitle`. Image upload as for any image (`maxImageSizeMB`, `imageFormatAllowed`) | `isBannerFeatureOn: true`. Limits: `numberOfBannersAllowed` (409 at the limit), `sizeOfImageUploadAllowedInBanner` | — | Owner, or staff role with the right action on `BANNERS` (view = list; create = new banner + its upload; update = edit, replace the file, order, hide/show, make default; delete) | `requireFeature` on `/api/banners`; limits in `bannerService` |
| Video banners | As above, plus video uploads (`mainVideoService`, `maxVideoSizeMB`, `videoFormatAllowed`) | As above, plus `isVideoUploadAllowedInBanner: true`, `numberOfVideosAllowedInBanner` (409 at the limit), `sizeOfVideoUploadAllowedInBanner`. Turned off later = video banners hidden on the website and delete-only in the admin panel | — | As above | `checkMediaModuleAccess` (before the file is read), `bannerService` |
| Website shows banners (`GET /api/banners/public`) | `isBannerFeatureOn: true` | `isBannerFeatureOn: true` (video banners only while `isVideoUploadAllowedInBanner`) | `showBanners: true` (or no settings document) | Only live ones: status A, started, not ended (the default ignores its end date). Public, no login. Empty list (not 403) when any switch is off, without querying the database | `bannerService.getPublicBanners` |
| Staff account can use a module | Module's flag ON (if it has one) | Module's flag ON (if it has one) | — | Account active, its RoleMaster role active and granting the action | `permissionService.getEffectivePermissions` |

## How to add a new feature

1. Add the flag to `constants/featureConstants.js` (it appears in WebsiteMaster and CompanyMaster automatically).
2. If it is an admin module, add it to `constants/moduleConstants.js` with that flag.
3. If the vendor can show/hide it, add the display setting to CompanySettings.
4. Add a row to the table above, and the new fields to [DATA_DICTIONARY.md](DATA_DICTIONARY.md).
5. Set the flag in MongoDB for WebsiteMaster and each paying vendor's CompanyMaster, then `npm run clear-cache`.
6. If the module stores images, videos or files, add it to `IMAGE_MODULES`, `VIDEO_MODULES` or `FILE_MODULES` in `constants/mediaConstants.js` (its `moduleCode` decides the permissions; its key becomes `/api/media/<type>/<key>`). For its own size limit, add a CompanyMaster field in MB (e.g. `sizeOfVideoUploadInBanner`) and name it as the entry's `sizeField`.
