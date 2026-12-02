# Landing Page – multi-vendor MERN platform

## What this project is
A multi-vendor landing-page website built on the MERN stack. Every vendor gets their own landing page on their own domain, and every vendor's data is separated by `vendorId`.

This project copies only the **idea** of my earlier project **e-commercev2** (https://github.com/ebrahimmorkas/e-commercev2): multi-vendor, the three-level feature switches, the controller + service split, Joi validations and the logger/Redis setup. The two projects are completely different. Never copy code or features from e-commercev2. Use it only as a reference for the idea, and only when I ask.

## The three control models
1. **WebsiteMaster** (global, a single document, **no vendorId**). Platform-wide switches. If a feature is OFF here, it is off for every vendor, even vendors who paid for it.
2. **CompanyMaster** (one per vendor). What the vendor has paid for. Example: vendor A paid for a feature, so it is ON for A; vendor B didn't, so it is OFF for B.
3. **CompanySettings** (one per vendor, set by the vendor). Company name, logo, contact details, social links, and display choices such as whether to show the banner on the home page.

## Website layout (LayoutMaster + PageContent)
- **LayoutMaster** (one per vendor, platform owner only): theme colours/fonts, a **shell** shown on every page (with one `outlet` node where the page goes), the **pages** (path, title, tree) and the link menus (`navigation.navbar/sidebar/footer`). Trees are nested `row` / `column` / `component` nodes; every node id is unique across the layout. Written **only** by `npm run apply-layout -- --file <file> --vendor <vendorId>` (`--dry-run` to only check), from JSON files in `Backend/layouts/` (`templates/` + `vendors/` files that `extends` a template and override only what differs; see `Backend/layouts/README.md`). The script validates everything (`utils/layoutValidator.js`), saves, and clears the cache. Like the other owner models: no routes, a read-only cached `layoutMasterService`.
- **PageContent** (one per layout node, set by the vendor in the **Page Content** admin module): the text, images and buttons of the Hero / Card / Sidebar nodes. A section without content isn't shown.
- **Public website**: `GET /api/site/public` returns layout + public company settings + page content in one request; `Frontend/src/site/` draws it (`SiteApp` -> `SitePage` -> `LayoutNode`; components in `src/site/components`, registered in `componentRegistry.js`). No active layout = "Coming soon".
- **Component designs** (the layout inside a component): a node's `design` is a small tree of `row` / `column` / `grid` containers and the component's **parts** (`constants/componentDesignConstants.js`: `COMPONENT_PARTS`, part options, `COMPONENT_PROP_DEFAULTS`, `BUILT_IN_DESIGNS`). Written inline, as a named design in the layout file's `designs`, or as the component's default design; apply-layout saves every component node with a complete `design` and `props`. The parts in a design decide which Page Content fields the vendor fills in (`utils/componentDesign.js`). Frontend: `src/site/design/` (`DesignTree`, shared parts); container classes in `src/site/layoutStyles.js`.
- **Animations** (platform owner only, a fixed list in `constants/animationConstants.js`): `theme.animation` (entrance / hover defaults, speed, page transition), a node's `animate` (entrance when it scrolls into view, `stagger` on containers) and `hover`, and behaviour props (Navbar `onScroll`, BannerSlider `transition` / `interval`, AnnouncementBar `mode`). apply-layout resolves `animate` / `hover` onto the nodes. Frontend: keyframes and hover classes in `src/index.css` (CSS only, transform / opacity, off for reduced motion), `src/site/animation/` (`useEntrance`: one shared IntersectionObserver; `useScrolled`). Keep `siteConstants.js` in sync.
- **Theme**: components use only the `site-*` Tailwind colours / fonts (`bg-site-primary`, `text-site-heading`, `font-site-heading`... defined in `src/index.css`), never fixed colours, so each vendor's theme applies. A node's `colors` overrides them for that node and its children.
- **New layout component** = backend `LAYOUT_COMPONENTS` entry + `COMPONENT_PROP_DEFAULTS` (+ `COMPONENT_PARTS` and `BUILT_IN_DESIGNS` if it has parts) (+ `CONTENT_FIELD_RULES`, content Joi schema in `pageContentValidations.js` and `CONTENT_IMAGE_FIELDS` if the vendor fills it in) + frontend component in `src/site/components` + `componentRegistry.js` + `siteConstants.js` (+ `admin/pages/pageContent/contentFields.js` for its form). Keep `siteConstants.js` in sync with `constants/layoutConstants.js`.

The platform owner (me) manages **Vendor, WebsiteMaster and CompanyMaster directly in MongoDB**. There are **no platform-owner routes, controllers or validations, and none should be created**. Their services (`vendorService`, `websiteMasterService`, `companyMasterService`) only read, with caching. After editing these in the DB, the cached copy is served until it expires (1 hour) or is cleared with `npm run clear-cache` (`scripts/clearCache.js`; options `--website-master`, `--vendor <vendorId>` (also clears that vendor's cached users, public announcements, public banners, layout and public page content), `--domain <domain>`). When a new model is cached, add its key to `utils/redisKeys.js` and to this script.

**Feature flags** are defined once in `constants/featureConstants.js`. Each flag exists with the **same name** in WebsiteMaster and CompanyMaster (`models/common/featureFlagFields.js`). A feature is ON only when it is ON in **both** documents and both documents are active. Check it with `requireFeature(flag)` on a route, or with `common.checkFeatureOnOrOff(flag, websiteMaster, companyMaster)` in code. Every new admin module needs an entry in `constants/moduleConstants.js`, with its feature flag or `null` if it is always on.

## Roles
`User.role` has only two values (`constants/authConstants.js` → `USER_ROLES`):
- `user`: a visitor of the vendor's website.
- `vendor`: someone who uses the admin panel.
  - `isOwner: true`: the vendor owner. Full access to every module the vendor has paid for. Created with `npm run create-owner` (`scripts/createVendorOwner.js`).
  - `isOwner: false`: a staff account the owner creates. What it can do comes from its **RoleMaster** role (`roleId`): view/create/update/delete per module.

## Middlewares and the `req` values they set
- `requestContext`: runs first and gives each request a requestId. The logger uses it.
- `vendorDetection`: finds the vendor from the request **domain** (`DEV_VENDOR_DOMAIN` is used on localhost in development). Sets `req.vendorId` (an ObjectId) and `req.vendorData`. **Always take vendorId from `req.vendorId`**, never from the body or URL.
- `ensureVendorDataCached`: loads from Redis and sets `req.websiteMasterData`, `req.companyMasterData` and `req.companySettingsData` (`null` when the vendor hasn't created settings yet). Returns 403 when CompanyMaster is missing or inactive. `getVendorConfig(req)` returns `{ websiteMaster, companyMaster, companySettings }`.
- `authenticate`: sets `req.user = { _id, vendorId, role, isOwner, roleId, name, email, phone, lastLoginAt }` (from the auth-user cache, not a query per request). `authenticate.optional` is for public pages (e.g. Home) that show more to a logged-in visitor. Routes that don't need a login (e.g. the Home page) skip `authenticate`.
- `authorize(...roles)`: e.g. `authorize(USER_ROLES.VENDOR)`.
- `checkPermission(moduleCode, action)`: owner = always allowed for provided modules; staff = what their RoleMaster role grants.
- `requireFeature(flag)`: blocks the route unless the feature is ON in both masters.
- `validate(schema, 'body' | 'params' | 'query')`: Joi validation.

`server.js` mounts every vendor route behind `[vendorDetection, ensureVendorDataCached]`.
Route order: `authenticate → authorize → checkPermission → requireFeature → validate → controller`.

## Coding rules (mandatory)
1. **Every function has a try/catch**, however small: controllers, services, middlewares, utils and validation helpers.
2. **Controllers:** the catch block contains only `logger.logException('Exception in <controller>.<function>', { vendorId: req.vendorId, error });`. `logException` saves an ErrorLog **and sends the 500 response itself**, so never call `sendSuccess`/`sendError` in a catch block.
3. **Services, utils and middleware factories:** the catch block contains only `throw error;`.
4. **Service → controller:** services return `common.returnResult(isSuccess, statusCode, message, meta)`. Unexpected errors are thrown, not returned.
5. **Controller → frontend:** send a service result with `common.sendResult(res, result, data)`. It calls `sendSuccess`, `sendError`, or `sendAccessDenied` for a 403. Call `sendError` directly only for checks the controller makes itself. Every 403 goes through `sendAccessDenied` (it saves an AccessDenied record).
6. **Keep logic in services.** Controllers only read `req`, call one service and send the result. Never put all the logic in the controller.
7. **Logging (`utils/logger.js`):** `logException` = the request failed (controllers and middlewares). `logWarning` = something failed but the request carries on (services). `logInfo` = information (meaningful events only). `logDebug` = per-request detail (cache hits, unknown domains).
8. **Use constants, never plain strings:** `STATUS` (`'A'`, `'I'`, `'D'`), `USER_ROLES`, `FEATURE_FLAGS`, `MODULES`, `ACTIONS`.
9. **Reuse the helpers in `utils/common.js`** before writing new ones: `getAll`, `getByID`, `updateById`, `updateMany`, `setActiveStatusToTrue/False`, `softDelete`, `hardDelete`, `deleteMany`, `checkWhetherDocumentExists`, `validateObjectId`, `isDuplicateKeyError`, `encodeId`/`decodeId`/`tryDecodeId`, `encryptSecret`/`decryptSecret`.
10. **Redis:** use `redisService.getOrSet(key, fetchFn, ttl)` and `redisService.del(key)`, with keys from `utils/redisKeys.js`. Clear the cache after every successful write. The app must still work when Redis is off (`IS_REDIS_SERVER_ON=0`) or down: Redis never blocks startup or a request, every read falls back to MongoDB, the client reconnects forever, and deletes that fail are retried once Redis is back.

## Performance (mandatory for every piece of code)
All code must be optimised: return results fast and use as little CPU, RAM and disk on the server as possible.
- **Queries:** use `.lean()` for reads, `.select()` only the fields needed, and an index for every filter/sort a query uses (compound indexes starting with `vendorId`). Never run a query inside a loop (no N+1): use `$in`, `bulkWrite`, `updateMany` or aggregation instead. Use `countDocuments`/`exists` instead of loading documents only to count or check them.
- **Lists are always paginated** (page/limit with a maximum limit) and never load a whole collection into memory. Use streams/cursors for large exports or jobs.
- **Parallelise** independent async work with `Promise.all`.
- **Cache** data read on most requests in Redis, with a TTL, and clear it on write.
- **Responses** contain only the fields the frontend needs.
- **Memory/disk:** no unbounded in-memory arrays, maps or caches; set limits on request bodies and uploads; TTL indexes for temporary data (sessions, OTPs); no debug or per-request logging that isn't needed.
- **Frontend:** lazy-load pages and heavy components, avoid unnecessary re-renders, and don't fetch the same data twice.
- **Soft-delete filters must match the partial indexes:** exclude deleted records with `status: { $in: ['A', 'I'] }`, not `$ne: 'D'`. MongoDB only uses a partial index (`partialFilterExpression: { status: { $in: ['A','I'] } }`) when the query contains that same condition.
- **Logging volume:** per-request or per-cache-hit messages are debug level only; `logInfo` is for meaningful events (created, updated, logged in...).
- **Don't reload what a middleware already loaded:** use `req.user`, `req.vendorData`, `req.websiteMasterData`, `req.companyMasterData`, `req.companySettingsData` instead of querying again.
- **Cache "not found" briefly** (e.g. 60s) for lookups that bots can trigger with random input (unknown domains), so they don't reach MongoDB every time.
- **Indexes in production:** `autoIndex` is off in production, so new indexes must be created on deploy (`npm run sync-indexes`).

### Performance helpers already in place (use them)
- `npm run sync-indexes` (`scripts/syncIndexes.js`, `--dry-run` to only list the changes) builds/drops indexes to match the models. **Run it on every deploy** and after adding or changing an index.
- `common.getAll(Model, filter, vendorId, { page, limit, sort, select })` is paginated (`resolvePagination` caps the limit at `PAGINATION.MAX_PAGE_SIZE`) and returns `{ [listKey], pagination: { page, limit, total, totalPages } }`. Validate list queries with `paginationQuerySchema` / `paginationFields` from `commonValidations.js`.
- Ordered lists (display order 1..n): `common.countPrecedence`, `clampPrecedence`, `previewPrecedence`, `makeRoomAtPrecedence`, `moveToPrecedence`, `closePrecedenceGap` (options `field`, `scope`). Used by Announcements and Banners; reuse them for any other ordered module. Admin side: `src/admin/shared/` (`useOrderedListPage`, `ScheduleOrderFields`, `ChooseNewDefaultDialog`, `OrderControls`, `UsageBar`, the confirmations).
- Media modules (`constants/mediaConstants.js`): `sizeField` (CompanyMaster size in MB) and `enabledField` (CompanyMaster Boolean that must be on, checked by `checkMediaModuleAccess` before the file is read). A module that limits its upload count or must not lose an upload in use hooks into `mediaService` (`checkModuleUpload`, `isMediaInUse`, `notifyModule`) - see the banner modules.
- `logger.logDebug` for per-request / per-cache-hit messages. Production logs rotate daily (pino-roll: `LOG_FILE_MAX_SIZE`, `LOG_FILES_KEPT`). ErrorLog and AccessDenied are deleted after `LOG_RETENTION_DAYS` (TTL index).
- `redisService.mget(keys)` / `mgetOrSet([{ key, fetch, ttl }])` read several keys in one round trip (`featureAccessService.loadVendorData` uses it for the three vendor documents).
- `userService.fetchAuthUser` caches the logged-in user for `authenticate` (`auth-user:<vendorId>:<userId>`, 5 min). **Call `userService.clearAuthUserCache(vendorId, userId)` after any write to a User** (profile, status, delete, password, login time).
- Unknown domains are cached as "not found" for 60 s (`vendorService.fetchVendorByDomain`).

## Documentation (keep in sync in the same change)
- **`docs/DATA_DICTIONARY.md`**: the meaning of every field of every model. Adding, removing or changing a model field means updating it.
- **`docs/FEATURE_MATRIX.md`**: which switches must be ON in WebsiteMaster, CompanyMaster and CompanySettings (plus permissions) for each feature to work. Adding a feature flag, module or display setting means adding a row.

## Models
- Every vendor-owned model spreads `...vendorIdField` and **every** model spreads `...auditFields` (both in `models/common/baseFields.js`), and uses `{ timestamps: true }`. Never write these fields by hand.
  - `vendorIdField` = `vendorId` (ObjectId, required, indexed).
  - `auditFields` = `status` (`'A' | 'I' | 'D'`, default `'A'`), `createdBy`, `updatedBy`, `deletedBy`, `activeMarkedBy`, `inActiveMarkedBy`, `activeMarkedDate`, `inActiveMarkedDate`, `deletedDate`.
- **Exceptions with no vendorId:** `WebsiteMaster` (global) and `Vendor` (its `_id` is the vendorId).
- Set audit fields only through `utils/audit.js`: `createAudit`, `updateAudit`, `statusChangeAudit`, `deleteAudit`, `getActorId(req)`.
- **Delete = soft delete** (status `'D'`). Every query excludes deleted records (`audit.notDeleted()` = `status: { $in: ['A', 'I'] }`, matching the partial indexes). Unique indexes use `partialFilterExpression` on non-deleted records.

## Validations (Joi)
- Every module has `middlewares/validations/<name>Validations.js` and uses it through `middlewares/validate.js` on its routes. Validate body, params and query.
- Reuse `commonValidations.js`: `objectId`, the id param schemas, `changeStatusSchema`, `personName`, `email`, `phone`, `password`.
- Every rule in the model must be validated: required fields, types, min/max length, enums, number ranges, formats (email, URL, phone, ObjectId), patterns, unique array items, and fields that depend on each other. Go well beyond the model after reading it carefully. Give every field a readable `.label()`. Update schemas require at least one field (`.min(1)`).
- Checks that need the database (e.g. "name already exists") belong in the service, not in Joi.

## Tech
- **Backend** (`Backend/`, CommonJS): Express **5**, Mongoose **9**, Joi 18, JWT access and refresh tokens in HttpOnly cookies (`RefreshToken` = sessions), bcryptjs, Redis, pino + pino-pretty. Email sending is not built yet (`services/notificationService.js` TODO).
- **Frontend** (`Frontend/`, ESM): React 19, Vite, Tailwind v4, react-router-dom 7.
  - Routing (`src/main.jsx`): `/admin/*` lazy-loads the admin panel (`src/admin/AdminApp.jsx`); every other path is the vendor's public website (`App.jsx` -> `src/site/SiteApp.jsx`, routes from the layout's pages). Admin URLs are deep-linkable (`/admin/login`, `/admin/announcements`).
  - Admin panel: `AuthProvider` loads `GET /api/auth/me` once (`useAuth()` -> `user`, `permissions`, `can(moduleCode, action)`, `login`, `logout`). The sidebar and routes come from `src/admin/adminModules.js`: a module shows when `/me` gives `view` on it (which already requires its feature flag ON in both masters). New admin module = page under `src/admin/pages/<module>/` + an entry in `adminModules.js`. Frontend copies of the backend constants are in `src/admin/constants.js` (keep in sync).
  - `apiClient` renews an expired access token once (`POST /auth/refresh-token`) and retries; if that fails it calls the `onUnauthorized` handler (the admin panel shows the login page).
  - Every API call goes through `src/utils/apiClient.js` (`api.get/post/put/patch/delete`, and `api.upload(path, field, file, { method, onProgress, signal })` for files, with upload progress). It opens the full-page Error screen (500 with `errorReference`) and the Access Denied screen (403 with `accessDeniedReference`), and throws `ApiError` with the field `errors` from a 400.
  - Reuse the components in `src/components/common/`. You can view them at `/?preview=components` in development. Pick an image/video with `MediaPicker` (preview, type tabs, client-side format/size check; the caller uploads on save). For confirmations in a flow use `useConfirm()` (`const ok = await confirm({...})`). Dates/times are shown and entered in IST (`src/utils/dateTime.js`, `DateTimePicker`); character counts use `src/utils/text.js` (an emoji = 1, HTML tags not counted). Frontend form validation lives in `src/utils/validations.js`.

## How to work with me
- **Branches:** never make changes directly on `main`. I will tell you which branch to work on. If I haven't, ask me before changing anything.
- **Clarifications first:** if anything is unclear, or you need a file you haven't seen, ask all your questions at once (or name the files you need) before writing any code. Don't assume anything.
