# Changelog

## 1.0.11

### Patch Changes

- fix issue admin cannot set custom theme colors

  make it clearly what semantic colors the admin is setting

  fixed redirect to correct website when connecting to Stripe Express

  addressed a reported security issue in realtime plugin

  set transactions to off in payload better auth database adapter

  Moved LiveKit server credentials out of .env into LiveKit Settings and added the 2-mode Modes with a Bunyaan Managed Service

  do not display any tiers for managed services, show only coming soon

  added icons for livekit collections

  group Livkit plugin Global settings with the other collections

- Updated dependencies
  - @bunyaan/locale-utils@1.0.11
  - @bunyaan/ui@1.0.11

## 1.0.10

### Patch Changes

- \- updated Eslint to version 10.0

  \- Added Stripe Express dual feature to enable admin switch their Stripe Express connected acocunts between test and live modes

  \- show the Bunyaan Express platform fee clearly in the admin panel

  \- removed seeding from create-asaas-app and add seeding pages button in admin panel

  \- added seed products, posts and services to website status

  \- append any user related page with my- to differentiate them clearly from other pages

  \- keep the seeding sample data at the bottom of the site status page

  \- organised the page slugs tab

  \- split dev and build commands for each app inside dev folder

  \- tightened all Dockerfiles so each dev app installs, builds, copies, and runs only itself, Also added the missin multisite plugin

- Updated dependencies
  - @bunyaan/locale-utils@1.0.10
  - @bunyaan/ui@1.0.10

## 1.0.9

### Patch Changes

- Added Asaas logos in public folder

  Added the ability to sepcify a media root folder to re-use the same S3 bucket with several apps and isloating each app in its own folder

  Added a new Plugin 'Payload-Livekit' which add a full integration between Payload nad Livekit

- Updated dependencies
  - @bunyaan/locale-utils@1.0.9
  - @bunyaan/ui@1.0.9

## 1.0.8

### Patch Changes

- Exclude EditableBackground fields from settings popup, Preserve group field hierarchy instead of flattenin

  use frontend editor on newsletter unsubscribe block fields

  allow AsaasButton to have editable label by default

  show conditional fields in FEE settings popup

  give different colors to the groups items to make them visually clear

  show ghost Asaas Button with no labels when editing mode is active

  fixed issue some buttons are still invisible in edit mode

  find an anchor element when enabling or disabling edit mode to keep scroll position

  by default close top level drawers and show sub-levels in Frontend Editor settings popup

  always render pen to edit the text next to the text

  fixed the scrolling issue cleanly, now scroll stays fixed when enabling or disabling edit mode

  added ability to live preview settings changes in frontend editor

  allow in place text editing for frontend editor

  added the ability to use image in the frontend editor from the exiting upload collection

  fixed mongo-in-memory not working in the scafoldded create-asaas-app

  fixed the testimonials collection in social plugin is disabled

  improved product and variations thumbnail size in admin panel

  fixed admin panel responsiveness issue for screen less than 1440px

  group auth blocks together

  add admin paths protection if no user is signed it, use optional env variable to restrict access to admin login or signup pages

  add admin paths protection if no user is signed it, use optional env variable to restrict access to admin login or signup pages

  fixed tracking visitor device type in Asaas analytics

  fixed broken unit tests

  remove redundent documentation files in multisite demo app

  added missing master prompt file

  update readme files

- Updated dependencies
  - @bunyaan/locale-utils@1.0.8
  - @bunyaan/ui@1.0.8

## 1.0.7

### Patch Changes

- fix Split Hero bock
- Updated dependencies
  - @bunyaan/locale-utils@1.0.7
  - @bunyaan/ui@1.0.7

## 1.0.6

### Patch Changes

- Added Asaas SDK

  refine locale system

  Improved Frontend Editor

- Updated dependencies
  - @bunyaan/locale-utils@1.0.6
  - @bunyaan/ui@1.0.6

## 1.0.5

## 1.0.4

### Patch Changes

- fixed asaas plugin exports, fixed ai not connecting in localhost

## 1.0.3

### Patch Changes

- updated all payload depencencies to v3.97.0 and next to v16.5.3

## 1.0.2

## 1.0.1

### Patch Changes

- separated client and server entry points

  Typescript declarations created

  all peer dependencies standardized

All notable changes to `@bunyaan/payload-frontend-editor` are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
This project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.1.0] — 2026-11-23

### Added

- `src/utils/csrf.ts` — shared CSRF double-submit cookie check extracted from endpoint files.
- `src/utils/constants.ts` — named constants for editor UI z-index values (`EDIT_BUTTON_Z_INDEX`, `POPOVER_Z_INDEX`) and `MAX_CONTENT_LENGTH`.
- `src/utils/responseHelpers.ts` — `secureJsonResponse()` helper that adds `X-Content-Type-Options: nosniff` and `Cache-Control: no-store` to every endpoint response.
- `src/__tests__/fieldPath.test.ts` — unit tests for `isValidFieldPath`, `setNestedField`, and `getNestedField`.
- `src/__tests__/sanitize.test.ts` — unit tests for `sanitizeText` in both `stripHtml` and `allowBasic` modes.
- `src/__tests__/rateLimiter.test.ts` — unit tests for `createRateLimiter` including window boundary conditions and multi-user isolation.
- `vitest.config.ts` — test runner configuration.
- `AbortController` support in `EditableText` — cancels any in-flight save when a newer save starts, preventing stale responses from overwriting recent edits.

### Changed

- Both inline-edit endpoints now use `secureJsonResponse()` instead of `Response.json()`, adding security headers uniformly.
- Error catch blocks no longer expose `error.message` to the client. Internal errors are logged server-side and the client receives a generic `'An internal error occurred'` message.
- `inlineEditImage.ts` — removed the duplicated local `checkCsrf` function; both endpoints now import the shared `checkCsrf` from `src/utils/csrf.ts`.
- `inlineEditImage.ts` — replaced `any` types with a typed `FieldLike` interface for schema traversal; removed remaining `as any` casts in favour of `as unknown as T` or typed narrowing.
- `EditableText` and `EditableImage` components import z-index values from `constants.ts` instead of repeating numeric literals in `style` props.
- `configureRoleChecks` and `getRoleChecks` are no longer re-exported from the package's public `index.ts`. They remain in `src/auth/roleChecks.ts` for internal backward compatibility but are marked `@internal`.

### Deprecated

- `configureRoleChecks` / `getRoleChecks` (internal): use `frontendEditorPlugin({ isAdmin, isEditor })` and `getRoleChecksFromRequest(req)` instead. These functions will be removed in v2.0.

### Security

- Server-side error messages are no longer forwarded to API clients; `error.message` values are only written to the server logger.
- All endpoint responses carry `X-Content-Type-Options: nosniff` and `Cache-Control: no-store`.
- Shared CSRF implementation ensures both endpoints apply the same validation logic.

---

## [1.0.0] — 2026-10-01

### Added

- Initial production release.
- `POST /api/inline-edit` — text field updates inside layout blocks.
- `POST /api/inline-edit-image` — image upload and upload-field update.
- `EditableText`, `EditableImage`, `EditableBackground` client components.
- `FrontendEditProvider` and `FrontendEditToolbar`.
- `editableImageField()` Payload field factory.
- `createRateLimiter` — sliding-window per-user rate limiter.
- `sanitizeText` — server-side XSS sanitization (`stripHtml` and `allowBasic` modes).
- `isValidFieldPath` — prototype pollution protection for field path inputs.
- CSRF double-submit cookie protection (opt-in via `csrfProtection: true`).
- Locale-aware saves using Payload's configured default locale as fallback.
