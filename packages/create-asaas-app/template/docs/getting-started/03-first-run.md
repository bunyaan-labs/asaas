← [Back to Documentation](../README.md)

---

# First Run

Seed your database and start the development server.

## Seed the Database

Asaas includes a seeding script that creates sample pages, products, services, and media:

```bash
pnpm seed
```

Interactive mode prompts for what to seed. Or use flags:

```bash
pnpm seed --all        # Seed everything
pnpm seed --pages      # Only pages
pnpm seed --products   # Only products
pnpm seed --services   # Only services
pnpm seed --posts      # Only blog posts
```

**What gets created:**
- CMS pages: home, about, contact, cart, checkout, account, etc.
- Sample products with variants and pricing
- Services for the booking system
- Blog posts with featured images
- Media assets across all upload collections

## Start Development Server

```bash
pnpm dev
```

Your app is now running:
- **Frontend**: [http://localhost:3030](http://localhost:3030)
- **Admin Panel**: [http://localhost:3030/admin](http://localhost:3030/admin)

## First Admin Registration

1. Open [http://localhost:3030/admin](http://localhost:3030/admin)
2. The first user registered becomes the **admin**
3. Fill in email and password to create your account

## Admin Checklist

After logging in, configure these essentials:

| Setting | Location | Purpose |
|---------|----------|---------|
| Site Name & Logo | Website Settings → Identity | Branding |
| Default Currency | Website Settings → Locales & Currencies | Pricing |
| Languages | Website Settings → Locales & Currencies | i18n |
| Theme Colors | Globals → Theme | Customize appearance |
| Navigation | Globals → Header | Menu links |

## Verify Everything Works

1. **Homepage loads**: Visit [http://localhost:3030](http://localhost:3030)
2. **Language switcher**: Switch between English and Arabic
3. **Theme toggle**: Try light/dark mode
4. **Admin panel**: Create a test page at `/admin/collections/pages`
5. **Frontend editing**: While logged in, click the edit toolbar on the frontend

## Common Issues

**Pages return 404**
- Check the page has status "Published" (not Draft)
- Run `pnpm seed --pages` if no pages exist

**CSS not loading**
- Run `pnpm generate:importmap`

**Type errors**
- Run `pnpm generate:types`

## Next Steps

→ [Deployment](./04-deployment.md) — Deploy to production

---

← [Back to Documentation](../README.md)
