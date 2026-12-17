# Custom Headers & Footers

This guide explains how to replace Asaas's default `AsaasHeader` and `AsaasFooter` components with your own branded implementations while staying fully connected to all platform features.

## Out-of-the-Box

Asaas ships with ready-to-use header and footer components that include:

**Default Header (`AsaasHeader`):**
- Site logo and navigation links
- Language switcher and currency selector
- Theme toggle (light/dark mode)
- Search bar integration
- Cart button with item count
- Notification bell for authenticated users
- Sign in/out buttons and account menu
- Responsive mobile menu

**Default Footer (`AsaasFooter`):**
- Configurable navigation columns
- Social media links
- Newsletter signup form
- Copyright notice with dynamic year
- Payment method icons
- Trust badges and certifications

For most projects, the default components work perfectly with just CMS configuration. Consider custom implementations when you need:
- Completely different layout or design
- Brand-specific navigation patterns (mega menus, sidebars)
- Custom interactive elements (product previews, live search)
- Integration with external systems

## Architecture Overview

Custom headers and footers follow a Server/Client split pattern:

```
src/globals/
├── Header/
│   ├── config.ts        # Payload schema (admin fields)
│   ├── Header.tsx       # Server Component (data fetching)
│   └── HeaderClient.tsx # Client Component (interactive UI)
└── Footer/
    ├── config.ts
    ├── Footer.tsx
    └── FooterClient.tsx
```

**Why this split?**
- **Server Component**: Fetches data securely, never leaks to client bundle
- **Client Component**: Handles interactivity with access to `useAsaas()` hooks

## Step 1: Define the Schema

Create the admin fields for your header in `src/globals/Header/config.ts`:

```ts
import { GlobalConfig } from 'payload'
import { link, editableImageField } from '@bunyaan/asaas/sdk/schema'

export const CustomHeaderConfig: GlobalConfig = {
  slug: 'header',
  label: 'Header',
  admin: {
    group: 'Layout',
  },
  fields: [
    // Logo configuration
    editableImageField({
      name: 'logo',
      label: 'Logo',
      relationTo: 'media',
    }),
    {
      name: 'logoText',
      type: 'text',
      label: 'Logo Text (fallback)',
      localized: true,
    },
    // Navigation links
    {
      name: 'navLinks',
      type: 'array',
      label: 'Navigation Links',
      maxRows: 8,
      fields: [
        {
          name: 'label',
          type: 'text',
          required: true,
          localized: true,
        },
        link({ appearances: false }),
      ],
    },
    // CTA Button
    {
      name: 'ctaButton',
      type: 'group',
      fields: [
        {
          name: 'show',
          type: 'checkbox',
          defaultValue: true,
        },
        {
          name: 'label',
          type: 'text',
          localized: true,
          defaultValue: 'Get Started',
        },
        link({ appearances: false, overrides: { name: 'link' } }),
      ],
    },
    // Feature toggles
    {
      name: 'showSearch',
      type: 'checkbox',
      defaultValue: true,
      label: 'Show Search',
    },
    {
      name: 'showLanguageSwitcher',
      type: 'checkbox',
      defaultValue: true,
      label: 'Show Language Switcher',
    },
    {
      name: 'showThemeToggle',
      type: 'checkbox',
      defaultValue: true,
      label: 'Show Theme Toggle',
    },
  ],
}
```

For the footer, create `src/globals/Footer/config.ts`:

```ts
import { GlobalConfig } from 'payload'
import { link, editableImageField } from '@bunyaan/asaas/sdk/schema'

export const CustomFooterConfig: GlobalConfig = {
  slug: 'footer',
  label: 'Footer',
  admin: {
    group: 'Layout',
  },
  fields: [
    // Footer columns
    {
      name: 'columns',
      type: 'array',
      label: 'Link Columns',
      maxRows: 4,
      fields: [
        {
          name: 'title',
          type: 'text',
          required: true,
          localized: true,
        },
        {
          name: 'links',
          type: 'array',
          fields: [
            {
              name: 'label',
              type: 'text',
              required: true,
              localized: true,
            },
            link({ appearances: false }),
          ],
        },
      ],
    },
    // Social links
    {
      name: 'socialLinks',
      type: 'array',
      fields: [
        {
          name: 'platform',
          type: 'select',
          options: [
            { label: 'Facebook', value: 'facebook' },
            { label: 'Twitter/X', value: 'twitter' },
            { label: 'Instagram', value: 'instagram' },
            { label: 'LinkedIn', value: 'linkedin' },
            { label: 'YouTube', value: 'youtube' },
            { label: 'TikTok', value: 'tiktok' },
          ],
        },
        {
          name: 'url',
          type: 'text',
          required: true,
        },
      ],
    },
    // Copyright
    {
      name: 'copyrightText',
      type: 'text',
      localized: true,
      defaultValue: '© {year} All rights reserved.',
      admin: {
        description: 'Use {year} for dynamic year',
      },
    },
    // Newsletter
    {
      name: 'showNewsletter',
      type: 'checkbox',
      defaultValue: true,
      label: 'Show Newsletter Signup',
    },
  ],
}
```

## Step 2: Create the Server Component

The server component fetches data and passes it to the client:

**`src/globals/Header/Header.tsx`:**

```tsx
import { asaasServer } from '@bunyaan/asaas/sdk/server'
import { CustomHeaderClient } from './HeaderClient'

export async function CustomHeader() {
  // Fetch header data with full type safety
  const data = await asaasServer.header()
  
  // Get additional context if needed
  const ctx = await asaasServer.context()
  
  return (
    <CustomHeaderClient 
      data={data} 
      siteName={ctx.settings?.siteName}
    />
  )
}
```

**`src/globals/Footer/Footer.tsx`:**

```tsx
import { asaasServer } from '@bunyaan/asaas/sdk/server'
import { CustomFooterClient } from './FooterClient'

export async function CustomFooter() {
  const data = await asaasServer.footer()
  const ctx = await asaasServer.context()
  
  return (
    <CustomFooterClient 
      data={data}
      siteName={ctx.settings?.siteName}
    />
  )
}
```

## Step 3: Build the Client Component

The client component handles all interactivity using `useAsaas()`:

**`src/globals/Header/HeaderClient.tsx`:**

```tsx
'use client'

import Link from 'next/link'
import { useAsaas } from '@bunyaan/asaas/sdk'
import {
  AsaasButton,
  HeaderCartButton,
  HeaderNotificationBell,
  HeaderSearch,
  LanguageSwitcher,
  ThemeToggle,
  MediaRenderer,
} from '@bunyaan/asaas/ui'

interface CustomHeaderClientProps {
  data: any
  siteName?: string
}

export function CustomHeaderClient({ data, siteName }: CustomHeaderClientProps) {
  const asaas = useAsaas()

  return (
    <header
      dir={asaas.i18n.dir}
      data-theme={asaas.theme.headerTheme ?? undefined}
      className={`${asaas.theme.tokens.header} sticky top-0 z-40 border-b border-border`}
    >
      <div className="container mx-auto flex h-16 items-center justify-between gap-4 px-4">
        {/* Logo */}
        <Link href={asaas.routing.urls.home} className="flex items-center gap-2">
          {data.logo ? (
            <MediaRenderer 
              src={data.logo} 
              className="h-8 w-auto" 
              alt={siteName || 'Logo'}
            />
          ) : (
            <span className="font-bold text-lg text-foreground">
              {data.logoText || siteName || 'Brand'}
            </span>
          )}
        </Link>

        {/* Navigation - Desktop */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
          {data.navLinks?.map((link: any, index: number) => (
            <Link
              key={index}
              href={link.link?.url || '#'}
              className="text-foreground hover:text-primary transition-colors"
            >
              {asaas.i18n.localizeText(link.label)}
            </Link>
          ))}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-2">
          {/* Search */}
          {data.showSearch !== false && <HeaderSearch />}

          {/* Language Switcher */}
          {data.showLanguageSwitcher !== false && 
           asaas.i18n.availableLocales.length > 1 && (
            <LanguageSwitcher variant="dropdown" />
          )}

          {/* Currency Selector */}
          {asaas.currency.supported.length > 1 && (
            <select
              aria-label={asaas.i18n.isRtl ? 'العملة' : 'Currency'}
              value={asaas.currency.code}
              onChange={(e) => asaas.currency.set(e.target.value)}
              className="rounded-lg border border-border bg-transparent px-2 py-1 text-xs"
            >
              {asaas.currency.supported.map((currency) => (
                <option key={currency} value={currency}>
                  {currency}
                </option>
              ))}
            </select>
          )}

          {/* Theme Toggle */}
          {data.showThemeToggle !== false && <ThemeToggle />}

          {/* Cart Button (only if ecommerce enabled) */}
          {asaas.settings.features.ecommerceEnabled && <HeaderCartButton />}

          {/* Auth-dependent buttons */}
          {asaas.auth.isAuthenticated ? (
            <>
              <HeaderNotificationBell />
              <AsaasButton
                variant="ghost"
                size="small"
                href={asaas.routing.urls.account}
              >
                {asaas.i18n.isRtl ? 'حسابي' : 'Account'}
              </AsaasButton>
            </>
          ) : (
            <>
              <AsaasButton
                variant="ghost"
                size="small"
                href={asaas.routing.urls.signIn}
              >
                {asaas.i18n.isRtl ? 'دخول' : 'Sign In'}
              </AsaasButton>
              {data.ctaButton?.show && (
                <AsaasButton
                  variant="primary"
                  size="small"
                  href={data.ctaButton.link?.url || asaas.routing.urls.register}
                >
                  {asaas.i18n.localizeText(data.ctaButton.label) || 'Get Started'}
                </AsaasButton>
              )}
            </>
          )}
        </div>
      </div>
    </header>
  )
}
```

**`src/globals/Footer/FooterClient.tsx`:**

```tsx
'use client'

import Link from 'next/link'
import { useAsaas, useNewsletterSubscription } from '@bunyaan/asaas/sdk'
import { AsaasButton, AsaasInput } from '@bunyaan/asaas/ui'
import { 
  Facebook, 
  Twitter, 
  Instagram, 
  Linkedin, 
  Youtube 
} from 'lucide-react'

const socialIcons: Record<string, any> = {
  facebook: Facebook,
  twitter: Twitter,
  instagram: Instagram,
  linkedin: Linkedin,
  youtube: Youtube,
}

interface CustomFooterClientProps {
  data: any
  siteName?: string
}

export function CustomFooterClient({ data, siteName }: CustomFooterClientProps) {
  const asaas = useAsaas()
  const newsletter = useNewsletterSubscription()

  // Replace {year} placeholder with current year
  const copyrightText = (data.copyrightText || '© {year} All rights reserved.')
    .replace('{year}', new Date().getFullYear().toString())

  return (
    <footer
      dir={asaas.i18n.dir}
      className={`${asaas.theme.tokens.footer} border-t border-border py-12`}
    >
      <div className="container mx-auto px-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Link Columns */}
          {data.columns?.map((column: any, index: number) => (
            <div key={index}>
              <h3 className="font-semibold text-foreground mb-4">
                {asaas.i18n.localizeText(column.title)}
              </h3>
              <ul className="space-y-2">
                {column.links?.map((link: any, linkIndex: number) => (
                  <li key={linkIndex}>
                    <Link
                      href={link.link?.url || '#'}
                      className="text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {asaas.i18n.localizeText(link.label)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {/* Newsletter Column */}
          {data.showNewsletter && (
            <div>
              <h3 className="font-semibold text-foreground mb-4">
                {asaas.i18n.isRtl ? 'النشرة البريدية' : 'Newsletter'}
              </h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  const formData = new FormData(e.currentTarget)
                  newsletter.subscribe({ 
                    email: formData.get('email') as string 
                  })
                }}
                className="space-y-2"
              >
                <AsaasInput
                  type="email"
                  name="email"
                  placeholder={asaas.i18n.isRtl ? 'بريدك الإلكتروني' : 'Your email'}
                  required
                />
                <AsaasButton
                  type="submit"
                  variant="primary"
                  size="small"
                  disabled={newsletter.loading}
                  className="w-full"
                >
                  {newsletter.loading
                    ? (asaas.i18n.isRtl ? 'جاري الاشتراك...' : 'Subscribing...')
                    : (asaas.i18n.isRtl ? 'اشترك' : 'Subscribe')}
                </AsaasButton>
                {newsletter.success && (
                  <p className="text-sm text-green-600">
                    {asaas.i18n.isRtl ? 'تم الاشتراك بنجاح!' : 'Subscribed successfully!'}
                  </p>
                )}
              </form>
            </div>
          )}
        </div>

        {/* Bottom Row */}
        <div className="mt-8 pt-8 border-t border-border flex flex-col md:flex-row items-center justify-between gap-4">
          {/* Copyright */}
          <p className="text-sm text-muted-foreground">
            {asaas.i18n.localizeText(copyrightText)}
          </p>

          {/* Social Links */}
          {data.socialLinks?.length > 0 && (
            <div className="flex items-center gap-4">
              {data.socialLinks.map((social: any, index: number) => {
                const Icon = socialIcons[social.platform]
                return Icon ? (
                  <a
                    key={index}
                    href={social.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted-foreground hover:text-foreground transition-colors"
                    aria-label={social.platform}
                  >
                    <Icon className="h-5 w-5" />
                  </a>
                ) : null
              })}
            </div>
          )}
        </div>
      </div>
    </footer>
  )
}
```

## Step 4: Register in Payload Config

Wire your custom schemas in `src/payload.config.ts`:

```ts
import { buildConfig } from 'payload'
import { asaasPlugin } from '@bunyaan/asaas'
import { CustomHeaderConfig } from './globals/Header/config'
import { CustomFooterConfig } from './globals/Footer/config'

export default buildConfig({
  // ... other config
  plugins: [
    asaasPlugin({
      // Replace default header/footer schemas
      header: CustomHeaderConfig,
      footer: CustomFooterConfig,
      
      // Or extend the default schemas:
      // header: { extraFields: [...] },
      // footer: { extraFields: [...] },
      
      // Or use a callback to modify defaults:
      // header: { fields: (defaults) => [...defaults, ...customFields] },
    }),
  ],
})
```

## Step 5: Mount in Layout

Finally, use your custom components in `src/app/(frontend)/layout.tsx`:

```tsx
import { AsaasLayout, asaasGenerateMetadata, asaasViewport } from '@bunyaan/asaas/views'
import { CustomHeader } from '@/globals/Header/Header'
import { CustomFooter } from '@/globals/Footer/Footer'

export const generateMetadata = asaasGenerateMetadata
export const viewport = asaasViewport

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <AsaasLayout
      headerComponent={CustomHeader}
      footerComponent={CustomFooter}
    >
      {children}
    </AsaasLayout>
  )
}
```

## Available `useAsaas()` Namespaces for Headers & Footers

| Namespace | Useful For |
|-----------|------------|
| `asaas.i18n` | `locale`, `dir`, `isRtl`, `localizeText()`, `t()` for translations |
| `asaas.theme` | `mode`, `isDark`, `toggle()`, `tokens`, `headerTheme` |
| `asaas.currency` | `code`, `supported`, `set()` for currency switcher |
| `asaas.settings` | `site`, `features` (ecommerceEnabled, bookingsEnabled, etc.) |
| `asaas.routing` | `urls` (home, signIn, cart, account, etc.), `navigate()` |
| `asaas.auth` | `user`, `isAuthenticated`, `signOut()` |
| `asaas.cart` | `totalCount`, `openDrawer()` for cart button |

## Pre-built UI Components

Asaas provides ready-to-use header components you can incorporate:

```tsx
import {
  HeaderCartButton,       // Cart icon with item count badge
  HeaderNotificationBell, // Notification dropdown
  HeaderSearch,           // Search input with modal
  LanguageSwitcher,       // Language dropdown or flags
  ThemeToggle,            // Light/dark mode button
  CurrencySwitcher,       // Currency dropdown
  UserMenu,               // Account dropdown with sign out
} from '@bunyaan/asaas/ui'
```

## Header Themes

Control header appearance per-page or per-section:

```tsx
// In your header component
<header data-theme={asaas.theme.headerTheme ?? undefined}>

// In page blocks, set header theme
asaas.theme.setHeaderTheme('dark')  // Force dark header
asaas.theme.setHeaderTheme('light') // Force light header
asaas.theme.setHeaderTheme(null)    // Reset to default
```

This is useful for hero sections with background images where you need a light or dark header regardless of the global theme.

## Mega Menu Example

For complex navigation with dropdowns and mega menus:

```tsx
'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useAsaas } from '@bunyaan/asaas/sdk'
import { ChevronDown } from 'lucide-react'

export function MegaMenuHeader({ data }: { data: any }) {
  const asaas = useAsaas()
  const [activeMenu, setActiveMenu] = useState<string | null>(null)

  return (
    <header dir={asaas.i18n.dir} className="sticky top-0 z-50 bg-background border-b">
      <div className="container mx-auto">
        <nav className="flex items-center h-16">
          {data.menuItems?.map((item: any) => (
            <div
              key={item.id}
              className="relative"
              onMouseEnter={() => setActiveMenu(item.id)}
              onMouseLeave={() => setActiveMenu(null)}
            >
              <button className="flex items-center gap-1 px-4 py-2 text-foreground hover:text-primary">
                {asaas.i18n.localizeText(item.label)}
                {item.children?.length > 0 && <ChevronDown className="h-4 w-4" />}
              </button>

              {/* Mega Menu Dropdown */}
              {item.children?.length > 0 && activeMenu === item.id && (
                <div className="absolute top-full start-0 w-[600px] bg-card border rounded-lg shadow-lg p-6">
                  <div className="grid grid-cols-3 gap-6">
                    {item.children.map((child: any) => (
                      <div key={child.id}>
                        <h4 className="font-semibold text-foreground mb-2">
                          {asaas.i18n.localizeText(child.label)}
                        </h4>
                        <ul className="space-y-1">
                          {child.links?.map((link: any) => (
                            <li key={link.id}>
                              <Link
                                href={link.url}
                                className="text-sm text-muted-foreground hover:text-primary"
                              >
                                {asaas.i18n.localizeText(link.label)}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </nav>
      </div>
    </header>
  )
}
```

## Extension Options

Instead of fully replacing schemas, you can extend the defaults:

### Add Extra Fields

```ts
asaasPlugin({
  header: {
    extraFields: [
      {
        name: 'announcement',
        type: 'text',
        localized: true,
        label: 'Announcement Bar Text',
      },
    ],
  },
})
```

### Modify Default Fields

```ts
asaasPlugin({
  header: {
    fields: (defaultFields) => [
      ...defaultFields,
      {
        name: 'megaMenuEnabled',
        type: 'checkbox',
        defaultValue: false,
      },
    ],
  },
})
```

### Hide Header/Footer

```ts
asaasPlugin({
  header: false,  // Completely disable
  footer: false,
})
```

## Best Practices

1. **Use semantic theme tokens**: Always use `asaas.theme.tokens` classes instead of hardcoded colors
2. **Support RTL**: Set `dir={asaas.i18n.dir}` on the root element and use logical CSS properties (`ms-*`, `me-*`, `ps-*`, `pe-*`, `text-start`, `text-end`)
3. **Check feature flags**: Use `asaas.settings.features.ecommerceEnabled` before showing cart buttons
4. **Use routing URLs**: Never hardcode paths like `/cart`—use `asaas.routing.urls.cart`
5. **Handle loading states**: Auth state may be pending initially—check `asaas.auth.isPending`
6. **Localize all text**: Use `asaas.i18n.localizeText()` for CMS content and `asaas.i18n.t()` for static strings
7. **Keep server/client split**: Never import `@bunyaan/asaas/sdk/server` in client components

## Related Guides

- [SDK Reference](./sdk-reference.md) - Complete `useAsaas()` and `asaasServer` API
- [Themes Advanced](./themes-advanced.md) - Theme tokens and customization
- [Rich Text Editor](./rich-text-editor.md) - Custom blocks with inline editing
- [Localization](./localization.md) - Multi-language support
