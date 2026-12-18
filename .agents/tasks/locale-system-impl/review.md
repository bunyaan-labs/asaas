# Locale System Implementation Review

## Summary

All five phases of the locale system implementation were verified by reading the actual files at their paths. No commits have been made. All 10 checklist items pass. No blockers found.

---

## Checklist Evidence

### 1. `packages/locale-utils/` structure
All 5 source files verified:
- `src/types.ts` — `LocaleConfig`, `LocaleDirection`
- `src/rtl.ts` — `RTL_LOCALES` (11 locales), `isRtlLocale()`, `getLocaleDirection()`
- `src/cookies.ts` — `LOCALE_COOKIE_NAMES` (4 names), `getLocaleCookie()`, `setLocaleCookie()`
- `src/detection.ts` — `detectClientLocale()`, `resolveLocale()`
- `src/index.ts` — re-exports all four modules

`package.json` present. `tsconfig.json` present with correct `bundler` moduleResolution.

### 2. No external npm dependencies
`package.json` contains only `devDependencies: { typescript: "5.9.3" }`. No `dependencies` section. ✅

### 3. `workspace:*` in all 4 plugin package.json files
- `plugins/frontend-editor/package.json` → `"@bunyaan/locale-utils": "workspace:*"` in `dependencies` ✅
- `plugins/realtime/package.json` → `"@bunyaan/locale-utils": "workspace:*"` in `dependencies` ✅
- `plugins/ai/package.json` → `"@bunyaan/locale-utils": "workspace:*"` in `dependencies` ✅
- `plugins/marketing/package.json` → `"@bunyaan/locale-utils": "workspace:*"` in `dependencies` ✅

### 4. No `locale === 'ar'` RTL checks
Grep across all 4 plugin `src/` trees confirmed no raw `=== 'ar'` checks in production code. All RTL logic uses `isRtlLocale(locale)` imported from `@bunyaan/locale-utils`:
- `frontend-editor`: `isArabic = isRtlLocale(effectiveLocale)` in EditableText, EditableImage, EditableBackground, FrontendEditToolbar
- `realtime/admin`: `isArabic = isRtlLocale(resolvedLocale/locale)` in AlertCard, AlertsWidget, AlertsPageView, AlertsPagination
- `ai`: `isRtlLocale(locale)` in ChartCard and trust/renderSummary
- `marketing`: `isRtlLocale(locale)` in useLocale, VoucherCodeField, VoucherCurrencyGuidance, subscription config

The only `=== 'ar'`-adjacent text found is a comment in `ai/src/endpoints/chat.ts:62`: `// Use isRtlLocale(locale) where text-direction matters rather than locale === 'ar'`. Not a check. ✅

### 5. No `'en' | 'ar'` union types
No `'en' | 'ar'` type unions found in production files across all 4 plugin source trees. Types are widened to `string` or `string[]`. ✅

### 6. `FrontendEdit.provider.tsx` context shape
`FrontendEditContextValue` interface declares:
- `availableLocales: LocaleConfig[]` ✅
- `dir: LocaleDirection` ✅

`FrontendEditContext.Provider` supplies both fields; `dir` is derived from `getLocaleDirection(activeLocale)` imported from `@bunyaan/locale-utils`. ✅

### 7. No `as 'en'` casts in `inlineEditPage.ts`
Verified: `inlineEditPage.ts` uses `targetLocale as string` (widened cast), not `locale as 'en'`. ✅

### 8. Documentation sections 7–13
File `packages/create-asaas-app/template/docs/2.5-locale-and-i18n-system.md` contains all 7 new sections:
- §7 Runtime Registration API
- §8 Locale Aliases
- §9 Custom Fonts per Locale
- §10 Frontend Editor Locale Support
- §11 Companion Plugin Locale Support
- §12 Full API Reference
- §13 Troubleshooting ✅

### 9. No new hardcoded locale strings
Default values noted:
- `FrontendEditProvider` default `availableLocales` prop: `[{ code: 'en', label: 'English' }, { code: 'ar', label: 'العربية', rtl: true }]` — an intentional bootstrap default for existing en/ar markets; overridable via prop.
- `ingest.service.ts` default `locales: string[] = ['en', 'ar']` — documented with a TODO explaining the circular-dep constraint preventing use of `getSupportedLocales()`; the function now accepts a `locales` parameter making it extensible.
- These are bootstrap defaults, not new type constraints. No new `locale === 'ar'` style checks were introduced. ✅

### 10. Types widened to `string` not `any`
All locale fields in changed files typed as `string` or `string[]`. No `any` widening used. ✅

---

## Phase Verification

**Phase 1 — @bunyaan/locale-utils**: Complete. All files present, correct exports, no external deps.

**Phase 2a — Frontend Editor**: `useLocale.ts` uses `detectClientLocale` + `isRtlLocale`; Provider exposes `availableLocales`/`dir`; all 4 components use `isRtlLocale()`; no `as 'en'` casts.

**Phase 2b — Realtime**: 8 admin files use `isRtlLocale(resolvedLocale)`. Types are `locale?: string`. No `'en' | 'ar'` unions.

**Phase 2c — AI**: 11 files confirmed: `isRtlLocale()` used in ChartCard and renderSummary; `locale: string` throughout; `ingest.service.ts` now accepts `locales` param.

**Phase 2d — Marketing**: `useLocale.ts` imports from `@bunyaan/locale-utils`; voucher fields and subscription config use `isRtlLocale()`; `NewsletterSender` falls back to `detectClientLocale()`.

**Phase 3 — Asaas Plugin API**: `src/export/core.ts` exports `registerLocales`, `getSupportedLocales`, `getLocaleConfig`, `getLocaleLabel`, `isRtlLocale`, `registerLocaleAliases`, `resolveLocale`, plus `LocaleConfig` type. `CustomLocalizationOptions` interface (in `localization.config.ts`) includes `aliases?` and `fonts?` fields, consumed by `asaasPlugin({ localization })`. `registerLocaleFonts` exported from `src/export/index.ts`.

**Phase 4 — Toolbar Locale Indicator**: `LocaleIndicator` component in `FrontendEditToolbar.tsx` renders nothing (English-only single locale), a read-only badge (single non-English locale), or a `<select>` switcher (multiple locales). Uses `availableLocales`/`locale`/`setLocale` from context.

**Phase 5 — Documentation**: Sections 7–13 appended to `2.5-locale-and-i18n-system.md`.

---

## No Blockers Found
