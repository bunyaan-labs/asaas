[← Back to Feature Guides](../README.md#-feature-guides)

---

# Locale & Internationalization

Add multiple languages and RTL support to your Asaas application.

---

## Out-of-the-Box Internationalization

**Asaas provides complete multi-language support with zero coding required.**

Everything is pre-built and works immediately:

| Feature | Description | Configuration |
|---------|-------------|---------------|
| **Multi-Language Content** | All content fields support localization | Built-in |
| **RTL Support** | Arabic, Hebrew, Farsi with automatic layout flip | Built-in |
| **Language Switcher** | Frontend dropdown to change language | Built-in component |
| **Admin UI Languages** | Payload admin in multiple languages | Built-in |
| **Date/Number Formatting** | Locale-aware formatting | Built-in |
| **URL Prefixes** | Optional `/en/`, `/ar/` URL structure | Configurable |

**Supported Languages**: English, Arabic, French, German, Spanish, Italian, Portuguese, Dutch, Turkish, Russian, Chinese, Japanese, Korean, and more.

**To add a language**: Admin → Website Settings → Locales & Currencies → Select languages. No code changes needed.

**To customize**: Override locale configuration in `payload.config.ts`, add custom translations, or extend with new languages.

**To disable**: Set `localization: false` in plugin options or remove languages from Website Settings.

---

## How It Works

Asaas handles three layers of localization:

| Layer | What It Does |
|-------|--------------|
| **Admin UI** | Payload admin panel language (buttons, labels) |
| **CMS Content** | Localized fields (title, description, content) |
| **Frontend UI** | UI strings, dates, currency formatting |

## Admin Configuration

Enable languages in the admin panel:

1. Go to `/admin` → **Globals** → **Website Settings**
2. Click **Locales & Currencies** tab
3. Select languages in **Supported Languages**

Only languages enabled here appear in the frontend language switcher.

## Adding a New Language

### Step 1: Register in Config

```typescript
// payload.config.ts
import { asaasPlugin } from '@bunyaan/asaas'

export default buildConfig({
  plugins: [
    asaasPlugin({
      localization: {
        locales: [
          { code: 'fr', label: 'Français' },
          { code: 'it', label: 'Italiano' },
          { code: 'fa', label: 'فارسی' }, // RTL auto-detected
        ],
        defaultLocale: 'en',
        fallback: true, // Untranslated content falls back to default
      },
    }),
  ],
})
```

### Step 2: Add UI Translations

Create `src/i18n/userLocales.ts`:

```typescript
export const customLocales = {
  fr: {
    common: {
      search: 'Rechercher',
      readMore: 'En savoir plus',
      loading: 'Chargement...',
    },
    auth: {
      signIn: 'Se connecter',
      signOut: 'Se déconnecter',
    },
  },
  it: {
    common: {
      search: 'Cerca',
      readMore: 'Leggi di più',
      loading: 'Caricamento...',
    },
  },
}
```

### Step 3: Enable in Admin

Go to Website Settings → Locales & Currencies → add your language to Supported Languages.

### Step 4: Translate Content

1. Open any Page, Post, or Product in admin
2. Click the locale pill (top-right)
3. Select the new language
4. Translate and save

## Using Locale in Components

### Language Switcher

```tsx
import { LanguageSwitcher } from '@bunyaan/asaas/ui'

// Dropdown (default)
<LanguageSwitcher />

// With icon
<LanguageSwitcher showIcon />

// Segmented pills
<LanguageSwitcher variant="segmented" />

// Restrict to specific languages
<LanguageSwitcher languages={['en', 'ar']} />
```

### Access Locale Context

```tsx
'use client'
import { useLocale } from '@bunyaan/asaas/providers'

function MyComponent() {
  const { locale, dir, t, formatDate, formatCurrency } = useLocale()
  
  return (
    <div dir={dir}>
      <p>{t('common.search')}</p>
      <p>{formatDate(new Date())}</p>
      <p>{formatCurrency(99.99)}</p>
    </div>
  )
}
```

### Server-Side Locale

```typescript
import { getRequestLocale } from '@bunyaan/asaas/core'

export default async function Page() {
  const locale = await getRequestLocale()
  
  const page = await payload.find({
    collection: 'pages',
    locale, // Pass to Payload queries
  })
}
```

## RTL Support

RTL languages (Arabic, Hebrew, Farsi, etc.) are auto-detected. The `<html>` tag automatically gets `dir="rtl"`.

### CSS Guidelines

Use **logical properties** instead of left/right:

| ❌ Physical | ✅ Logical |
|------------|-----------|
| `ml-4`, `mr-4` | `ms-4`, `me-4` |
| `pl-4`, `pr-4` | `ps-4`, `pe-4` |
| `text-left`, `text-right` | `text-start`, `text-end` |
| `left-0`, `right-0` | `start-0`, `end-0` |
| `border-l`, `border-r` | `border-s`, `border-e` |

**Example:**

```tsx
// ✅ Correct — works in both LTR and RTL
<div className="ms-4 ps-6 text-start border-s-2">

// ❌ Avoid — doesn't flip for RTL
<div className="ml-4 pl-6 text-left border-l-2">
```

## Custom Fonts per Locale

```typescript
asaasPlugin({
  localization: {
    fonts: {
      ar: {
        fontFamily: 'IBM Plex Sans Arabic, system-ui',
        googleFontUrl: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic',
      },
      fa: 'Vazirmatn, system-ui, sans-serif',
    },
  },
})
```

## Translate Admin Panel

Import official Payload translations:

```typescript
import { fr } from '@payloadcms/translations/languages/fr'
import { it } from '@payloadcms/translations/languages/it'

asaasPlugin({
  localization: {
    supportedLanguages: { fr, it },
  },
})
```

Switch admin language: User avatar → Account Settings → Language.

## Programmatic Switching

```typescript
import { switchLocale } from '@bunyaan/asaas/utils'

// Switch with page reload
switchLocale('ar')

// Switch without reload (SPA-style)
switchLocale('fr', { reload: false })
```

## Best Practices

1. **Enable fallback**: Set `fallback: true` so untranslated content shows the default language
2. **Test RTL**: Always verify Arabic/Hebrew layouts
3. **Use logical properties**: Ensures RTL works automatically
4. **Translate SEO fields**: Don't forget meta titles and descriptions

## Related

- [Themes Guide](./themes.md) — Fonts can be set per locale
- [Tutorial: Locale](../tutorial/03-locale.md) — Step-by-step locale setup

---

[← Back to Feature Guides](../README.md#-feature-guides)
