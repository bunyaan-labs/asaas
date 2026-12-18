← [Back to Documentation](../README.md)

---

# Lesson 4: Add Multiple Languages

Let's make our clinic accessible in English, Arabic, and Italian.

## Configure Locales

Edit `src/payload.config.ts`:

```typescript
import { asaasPlugin } from '@bunyaan/asaas'
import { it } from '@payloadcms/translations/languages/it'
import { ar } from '@payloadcms/translations/languages/ar'

export default buildConfig({
  plugins: [
    asaasPlugin({
      modules: {
        payments: true,
        reservations: true,
      },
      localization: {
        locales: [
          { code: 'en', label: 'English' },
          { code: 'ar', label: 'العربية' },
          { code: 'it', label: 'Italiano' },
        ],
        defaultLocale: 'en',
        fallback: true,
        // Admin panel translations
        supportedLanguages: { ar, it },
      },
    }),
  ],
})
```

Restart the dev server:

```bash
# Stop with Ctrl+C, then:
pnpm dev
```

## Add UI Translations

Create `src/i18n/userLocales.ts`:

```typescript
export const customLocales = {
  ar: {
    common: {
      bookNow: 'احجز الآن',
      ourServices: 'خدماتنا',
      contactUs: 'اتصل بنا',
      aboutUs: 'من نحن',
      home: 'الرئيسية',
      readMore: 'اقرأ المزيد',
      viewAll: 'عرض الكل',
    },
    clinic: {
      welcome: 'مرحباً بكم في عيادتنا',
      bookAppointment: 'احجز موعد',
      ourTeam: 'فريقنا',
    },
  },
  it: {
    common: {
      bookNow: 'Prenota Ora',
      ourServices: 'I Nostri Servizi',
      contactUs: 'Contattaci',
      aboutUs: 'Chi Siamo',
      home: 'Home',
      readMore: 'Leggi di più',
      viewAll: 'Vedi tutti',
    },
    clinic: {
      welcome: 'Benvenuti nella nostra clinica',
      bookAppointment: 'Prenota un appuntamento',
      ourTeam: 'Il Nostro Team',
    },
  },
}
```

## Enable Languages in Admin

1. Go to `/admin` → **Globals** → **Website Settings**
2. Click **Locales & Currencies** tab
3. In **Supported Languages**, select:
   - English
   - العربية (Arabic)
   - Italiano (Italian)
4. Save

## Translate Page Content

### Translate Home Page

1. Go to **Collections** → **Pages** → **Home**
2. Notice the locale pill in the top-right (shows "English (en)")
3. The fields you see are for English

**Translate to Arabic:**
1. Click the locale pill → Select **العربية (ar)**
2. Translate the fields:
   - **Title**: "عيادة ابتسامة مشرقة"
   - Translate all block content (titles, descriptions)
3. Save

**Translate to Italian:**
1. Click the locale pill → Select **Italiano (it)**
2. Translate the fields:
   - **Title**: "Clinica Bright Smile"
   - Translate all block content
3. Save

### Repeat for Other Pages

Translate the About and Contact pages the same way.

**Tip**: Non-localized fields (like slug) are shared across all locales. Only text content needs translation.

## Translate Navigation

1. Go to **Globals** → **Header**
2. The navigation labels are localized
3. Switch to Arabic locale and translate menu items:
   - Home → الرئيسية
   - About → من نحن
   - Services → الخدمات
   - Contact → اتصل بنا
   - Book Now → احجز الآن
4. Switch to Italian and translate
5. Save

## Test Language Switching

1. Visit [http://localhost:3030](http://localhost:3030)
2. Find the language switcher (usually in header)
3. Switch to Arabic:
   - Page should flip to RTL (right-to-left)
   - Content should be in Arabic
4. Switch to Italian:
   - Page should be LTR
   - Content should be in Italian

## Verify RTL Layout

When viewing in Arabic:
- ✅ Text aligns to the right
- ✅ Navigation reads right-to-left
- ✅ Layout mirrors correctly

## Using Translations in Code

If you create custom components:

```tsx
'use client'
import { useLocale } from '@bunyaan/asaas/providers'

function WelcomeMessage() {
  const { t, dir } = useLocale()
  
  return (
    <div dir={dir}>
      <h1>{t('clinic.welcome')}</h1>
      <button>{t('clinic.bookAppointment')}</button>
    </div>
  )
}
```

## What We've Done

✅ Configured 3 locales (EN, AR, IT)  
✅ Added admin panel translations  
✅ Created custom UI translations  
✅ Enabled languages in Website Settings  
✅ Translated page content  
✅ Translated navigation  
✅ Verified RTL support for Arabic

## Next Step

Now let's add multi-currency support so prices display in GBP, USD, and EUR.

→ [Lesson 5: Add Multiple Currencies](./05-currency.md)

---

← [Back to Documentation](../README.md)
