← [Back to Documentation](../README.md)

---

# Lesson 1: Project Setup

Let's scaffold our clinic website project.

## Create the Project

Open your terminal and run:

```bash
npx create-asaas-app@latest bright-smile-clinic
```

When prompted:
- **Package manager**: Select `pnpm`
- **Database**: Select `mongodb`

```bash
cd bright-smile-clinic
pnpm install
```

## Configure Environment

Edit `.env`:

```env
# Server
PORT=3030
NEXT_PUBLIC_SERVER_URL=http://localhost:3030

# Database
DATABASE_URL=mongodb://127.0.0.1:27017/bright-smile-clinic

# Security (generate random strings)
PAYLOAD_SECRET=your-secret-key-at-least-32-characters-long
BETTER_AUTH_SECRET=another-secret-key-for-auth-sessions

# Email (optional for development)
# SMTP_HOST=smtp.example.com
# SMTP_USER=...
# SMTP_PASS=...
```

## Enable Required Modules

Edit `src/payload.config.ts`:

```typescript
import { asaasPlugin } from '@bunyaan/asaas'

export default buildConfig({
  // ... existing config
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

## Seed Initial Data

Run the seeding script to populate all foundational pages:

```bash
pnpm seed
```

This creates all the essential CMS pages including:
- Home, About, Contact
- Login, Register, Forgot Password
- Account, Profile, Security
- Cart, Checkout, Order Confirmation
- Booking pages
- And more...

### Explore Seeded Pages

After seeding, let's explore what was created:

1. **View All Pages**: Go to `/admin` → **Collections** → **Pages**
   - You'll see ~20+ pages created automatically
   - Each page has blocks pre-configured

2. **Check Page Slugs**: Go to `/admin` → **Globals** → **Website Settings** → **Page Slugs** tab
   - See how each special page URL is configured
   - You can customize these slugs for localization (e.g., `/السلة` instead of `/cart`)

3. **View Page Templates**: Go to `/admin` → **Collections** → **Page Templates**
   - See the template for Services detail pages
   - Templates control how collection items (services, products) are displayed

> **Tip**: The seeded pages are starting points. You'll customize them throughout this tutorial.

## Start Development Server

```bash
pnpm dev
```

Open two browser tabs:
- **Frontend**: [http://localhost:3030](http://localhost:3030)
- **Admin**: [http://localhost:3030/admin](http://localhost:3030/admin)

## Create Admin Account

1. Go to [http://localhost:3030/admin](http://localhost:3030/admin)
2. You'll see the registration form
3. Create your admin account:
   - Email: `admin@brightsmile.com`
   - Password: Choose a strong password

## Quick Admin Tour

After logging in, explore:

| Section | Purpose |
|---------|---------|
| **Collections → Pages** | CMS pages |
| **Collections → Services** | Clinic services |
| **Globals → Website Settings** | Site configuration |
| **Globals → Theme** | Colors and fonts |
| **Globals → Header/Footer** | Navigation |

## Configure Basic Settings

1. Go to **Globals** → **Website Settings**
2. Update:
   - **Site Name**: "Bright Smile Clinic"
   - **Default Country**: United Kingdom
   - **Time Zone**: Europe/London

3. Click **Save**

## Verify It Works

1. Visit [http://localhost:3030](http://localhost:3030)
2. You should see:
   - A basic homepage
   - Header with logo placeholder
   - Footer with links

## What We've Done

✅ Created a new Asaas project  
✅ Configured environment variables  
✅ Enabled payments and reservations modules  
✅ Seeded initial pages  
✅ Created admin account  
✅ Configured basic settings

## Next Step

Now let's create the actual pages for our clinic.

→ [Lesson 2: Website Settings](./02-website-settings.md)

---

← [Back to Documentation](../README.md)
