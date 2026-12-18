# Asaas Custom UI & Headless SDK Skill (`@bunyaan/asaas/sdk`)

> Use this skill whenever a developer asks to **build custom UI blocks**, **replace generic Asaas blocks** (e.g., Booking Wizard, Product Grid, Single Service, Single Product, Cart, Account Portal), **build a custom Header or Footer**, or **connect a custom UI component to Asaas backend data, actions, localization, currencies, themes, or inline editing**.

---

## 1. Unified SDK Subpaths (Always Prefer Over Hunting 30+ Subpaths)

| Subpath | Environment | Import Here For |
| :--- | :--- | :--- |
| **`@bunyaan/asaas/sdk`** | Client (`'use client'`) | `useAsaas()`, `asaas` / `asaasClient`, `createAsaasClient()`, headless hooks (`useBookingFlow`, `useCheckoutFlow`, `useOrderConfirmation`, `useAccountSecurity`, `useCatalog`, `useSocialEngagement`, `useContactForm`, `useNewsletterSubscription`, `useSiteSearch`, `useUserPortal`), `PaymentMethodTabs`, `registerAdapters`, `NotificationPreferencesForm`, `PushNotificationToggle`, `getCountriesList`, `EditableText`, `EditableImage`, `EditableBackground`, `ASAAS_THEME_TOKENS`, `registerBlockComponent(s)`, `extendAsaasPlugin` |
| **`@bunyaan/asaas/sdk/server`** | RSC / Server-Only | `asaasServer` (`context`, `header`, `footer`, `settings`, `theme`, `urls`, `pricing`, `collections`, `globals`, `products`, `services`, `posts`, `faqs`, `categories`, `profiles`), plus `getHeaderData`, `getFooterData`, `getPageUrls`, `appSettingsCache`, `getRequestLocale`, `getItemPrice` |
| **`@bunyaan/asaas/sdk/schema`** | `payload.config.ts` / Block `config.ts` / CLI | `defineBlock()`, `createBlockLocales()`, `commonBlockFields` (`alternateBgColor`, `sectionHeader`, `mediaImage`, `ctaButton`), all `@bunyaan/asaas/fields` factories, `hideBlock`, `registerBlock`, `DEFAULT_BLOCK_GROUPS` |
| **`@bunyaan/asaas/ui`** | Client / Shared | Pre-styled Asaas UI primitives (`AsaasButton`, `AsaasInput`, `AsaasField*`, `AsaasSelect`, `AsaasModal`, `MediaRenderer`, `MultilineText`, `Price`, `Pagination`, `HeaderSearch`, `HeaderCartButton`, `HeaderNotificationBell`, `LanguageSwitcher`, `ThemeToggle`) |

**Strict Boundary Rule:**
- Never import `@bunyaan/asaas/sdk/server`, `payload`, `@payload-config`, or `'only-server'` modules inside `'use client'` files.
- Never import `@bunyaan/asaas/sdk` (client hooks) or React UI components inside `payload.config.ts` or block `config.ts` files — keep schemas strictly in `@bunyaan/asaas/sdk/schema`.

---

## 2. Domain-to-SDK Hook Decision Matrix

| What You Are Building / Replacing | Server Layer (`@bunyaan/asaas/sdk/server`) | Client Hook / API (`@bunyaan/asaas/sdk`) |
| :--- | :--- | :--- |
| **Custom Booking Wizard / Service Booking Form** | `asaasServer.services.list()` | `useBookingFlow({ initialService, lockService, allowResourceSelection, checkoutSlug })` + `useAsaas()` |
| **Custom Checkout / Order Confirmation Replacement** | — | `useCheckoutFlow({ returnBookingSlug })` + `PaymentMethodTabs`, and `useOrderConfirmation()` |
| **Custom Cart Page / Floating Cart Drawer** | — | `useAsaas().cart` (`items`, `isDrawerOpen`, `openDrawer`, `closeDrawer`, `proceedToCheckout`) + `<AsaasLayout cartDrawerComponent={...} />` |
| **Custom Products / Services / Posts Listing** | `asaasServer.products.list()`, `asaasServer.services.list()`, `asaasServer.posts.list()` | `useCatalog({ collection, includeFilters: true })` + `useAsaas()` |
| **Custom Single Service / Product / Post Template** | `asaasServer.pricing.resolve(doc)` | `useAsaas().page.document` + `asaas.currency.resolve()` + `useSocialEngagement()` |
| **Custom Likes / Favourites / Reviews / Share UI** | — | `useSocialEngagement({ collection, id, includeDistribution: true })` |
| **Custom Contact / Lead Capture Block** | — | `useContactForm()` + `asaas.content.submitForm()` |
| **Custom Newsletter / Unsubscribe Block** | — | `useNewsletterSubscription({ loadCategories: true })` |
| **Custom Search Input / Results Page** | — | `useSiteSearch({ limit, searchIn })` |
| **Custom Customer Account / Profile / Security (2FA)** | `asaasServer.auth.currentUser()`, `asaasServer.profiles.getPublic(id)` | `useUserPortal({ autoFetch: true })`, `useAccountSecurity()`, `useAsaas().auth`, `NotificationPreferencesForm`, `PushNotificationToggle`, `getCountriesList` |
| **Custom Branded Header** | `asaasServer.header<MyHeader>()` | `useAsaas()` (`i18n`, `theme.headerTheme`, `theme.tokens.header`, `currency`, `routing.urls`, `cart`, `auth`) |
| **Custom Branded Footer** | `asaasServer.footer<MyFooter>()` | `useAsaas()` (`i18n`, `theme.tokens.footer`, `routing.urls`, `settings.site`) |

---

## 3. Mandatory Asaas Block Design Principles (Apply on Every Custom Block)

1. **Dynamic CMS Pages (`pages` & `page-templates`)**: Render custom UI blocks through CMS pages / `<RenderBlocks>`, not hardcoded Next.js page routes.
2. **Payload Block Triad**: Every block has `config.locales.ts`, `config.ts` (`defineBlock` from `@bunyaan/asaas/sdk/schema`), and `Component.tsx` (or thin RSC wrapper `Component.tsx` + `Component.client.tsx`).
3. **Complete Backend Decoupling**: Zero `payload` / `@payload-config` imports inside `'use client'`. Use `useAsaas()`, `asaas`, and headless hooks on the client; pass only serializable props from `asaasServer`.
4. **Reuse or Wrap Asaas UI (`@bunyaan/asaas/ui`)**: Prefer `AsaasButton`, `AsaasInput`, `AsaasField*`, `MediaRenderer`, `MultilineText`, and `Price`. Never drop raw unstyled `<button>` or `<input>` controls for core actions.
5. **Semantic Theme Compliance (Light & Dark Modes)**: Always use `asaas.theme.sectionBg(alternateBgColor)`, `asaas.theme.tokens.*` (`bg-background`, `bg-surface theme-alt-bg`, `bg-card`, `text-foreground`, `text-muted-foreground`, `border-border`), or `asaas.theme.palette` — never hardcode `bg-white`, `text-black`, `bg-gray-*`, or raw hex colors.
6. **Locale & RTL/LTR Ready**: Use `localized: true` + `createBlockLocales()` in schemas; apply `dir={asaas.i18n.dir}`, `asaas.i18n.localizeText()`, and logical Tailwind classes (`ms-*`, `me-*`, `ps-*`, `pe-*`, `text-start`, `text-end`).
7. **Frontend Visual Inline Editing**: Use `commonBlockFields.mediaImage()` (or `editableImageField({ relationTo: 'page-media', asGroup: true, overrides: { name: '...', localized: true } })` for per-locale images) in schemas. Wrap editable copy and display numbers/KPI metrics (`50+`, `175K`) stored as localized `text` fields with `<EditableText {...asaas.editor.editableProps(pageId, blockId, 'field')} />`, and pass `locale={asaas.i18n.locale}` to `<EditableImage>` (avoid `overflow-hidden` on its immediate wrapper).
8. **Website Settings, Dynamic URLs & Money Contract**: Gate modules via `asaas.settings.features.*`, link using `asaas.routing.urls` and `asaas.routing.detailUrl(collection, doc)`, and resolve prices via `asaas.currency.resolve()` / `asaas.currency.format()` or `<Price doc={...} />`.
9. **Header/Footer Separation**: Keep Header/Footer `GlobalConfig` definitions in `src/globals/<Name>/config.ts` (`payload.config.ts`) and React UI in `src/globals/<Name>/<Name>.tsx` (`app/(frontend)/layout.tsx`).
10. **Clean Registration & Block Replacement**: Register new schemas via `asaasPlugin({ extraBlocks })`, override schemas via `overrides`, hide generic built-ins via `hideBlocks`, and bind custom React renderers via `registerBlockComponents()` or `<AsaasCatchAllPage components={...} />`.

---

## 4. Quick Code Templates

### Custom Block Schema (`config.ts`)

```ts
import { commonBlockFields, createBlockLocales, defineBlock } from '@bunyaan/asaas/sdk/schema'

const locales = createBlockLocales({
  singular: { en: 'Studio Spotlight', ar: 'عرض مميز' },
  plural: { en: 'Studio Spotlights', ar: 'عروض مميزة' },
})

export const StudioSpotlightConfig = defineBlock({
  slug: 'studioSpotlight',
  labels: { singular: locales.singular, plural: locales.plural },
  group: 'Content & Layout',
  fields: [
    ...commonBlockFields.sectionHeader({ includeEyebrow: true }),
    commonBlockFields.mediaImage({ name: 'banner' }),
    commonBlockFields.ctaButton(),
  ],
})
```

### Replacing a Built-In Block UI (e.g. Booking Wizard)

```tsx
'use client'
import { useAsaas, useBookingFlow, EditableText } from '@bunyaan/asaas/sdk'
import { AsaasButton } from '@bunyaan/asaas/ui'

export function CustomBookingWizard(props: any) {
  const asaas = useAsaas()
  const booking = useBookingFlow({
    initialService: typeof props.defaultService === 'object' ? props.defaultService : null,
    lockService: Boolean(props.lockService),
    allowResourceSelection: props.allowResourceSelection !== false,
  })
  // Render your brand UI using booking.steps, booking.step, booking.slots, booking.pricing, booking.submit()
  return (
    <section dir={asaas.i18n.dir} className={asaas.theme.sectionBg(props.alternateBgColor)}>
      {/* ... */}
    </section>
  )
}
```

Then wire into `<AsaasCatchAllPage components={{ 'booking-wizard': CustomBookingWizard }} />` (or `registerBlockComponents({ 'booking-wizard': CustomBookingWizard })`).

> **Full Guide & Examples**: See `docs/2.12-custom-blocks-headers-footers-sdk.md`.
