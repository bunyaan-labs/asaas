← [Back to Documentation](../README.md)

---

# Project Structure

Understanding what's in your scaffolded Asaas project.

## Directory Layout

```
my-app/
├── src/
│   ├── app/
│   │   ├── (frontend)/           # Public website routes
│   │   │   ├── [...slug]/        # Catch-all CMS page router
│   │   │   │   └── page.tsx
│   │   │   ├── layout.tsx        # Root layout with AsaasLayout
│   │   │   ├── page.tsx          # Homepage
│   │   │   ├── not-found.tsx     # 404 page
│   │   │   └── globals.css       # Tailwind + Asaas tokens
│   │   │
│   │   ├── (payload)/            # Admin panel routes
│   │   │   └── custom.scss       # Admin panel styles
│   │   │
│   │   ├── sitemap.ts            # Auto-generated sitemap
│   │   └── robots.ts             # Robots.txt
│   │
│   ├── payload.config.ts         # Payload CMS + Asaas plugin config
│   ├── proxy.ts                  # Middleware (maintenance mode, security)
│   └── seed.ts                   # Database seeding script
│
├── public/                       # Static assets
├── .env                          # Environment variables
├── package.json
└── next.config.ts
```

## Key Files

### `src/payload.config.ts`

The main configuration file. This is where you:
- Configure `asaasPlugin()` options
- Enable/disable modules (payments, reservations, analytics)
- Set up role-based access control
- Add custom collections

```typescript
import { asaasPlugin } from '@bunyaan/asaas'

export default buildConfig({
  plugins: [
    asaasPlugin({
      modules: {
        payments: true,
        reservations: true,
      },
    }),
  ],
})
```

### `src/app/(frontend)/layout.tsx`

The root layout wraps your app with:
- Theme provider (light/dark mode)
- Locale provider (i18n, RTL support)
- Cart drawer
- Header & Footer from CMS
- Frontend edit toolbar

```tsx
import { AsaasLayout } from '@bunyaan/asaas/views'

export default async function RootLayout({ children }) {
  return <AsaasLayout>{children}</AsaasLayout>
}
```

### `src/app/(frontend)/[...slug]/page.tsx`

The catch-all router handles all CMS pages dynamically:
- `/about` → Pages collection, slug: "about"
- `/products/widget` → Products collection
- `/booking` → Booking wizard

No manual routing needed — pages created in admin appear automatically.

## Admin Panel Configuration

Most settings are managed in the Payload Admin panel (`/admin`):

| Global | Purpose |
|--------|---------|
| **Website Settings** | Site name, logo, currencies, locales, maintenance mode |
| **Theme** | Colors, fonts, dark mode |
| **Header** | Navigation menu, logo |
| **Footer** | Links, copyright, social |
| **Payment Settings** | Stripe, PayPal, Mollie keys |

## Next Steps

→ [First Run](./03-first-run.md) — Seed data and start the server

---

← [Back to Documentation](../README.md)
