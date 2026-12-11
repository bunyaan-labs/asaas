# Globals Overview

Globals are site-wide settings and configuration that apply to your entire website.

## What Are Globals?

Unlike collections (which contain multiple documents), each global is a single configuration object. Globals control site-wide branding, settings, and configuration.

## Key Globals in Asaas

### Branding & Appearance
- **Theme** — Site colors, fonts, typography (`/admin/globals/theme`)
  - Logo (light and dark variants)
  - Primary, secondary, accent colors
  - Font families and sizes
  - Spacing values

- **Header** — Header navigation and logo (`/admin/globals/header`)
  - Navigation menu items
  - Header logo override
  - Call-to-action buttons
  - Mobile menu settings

- **Footer** — Footer configuration (`/admin/globals/footer`)
  - Footer links and navigation
  - Copyright text
  - Social media links
  - Newsletter signup form

### Website Settings
- **Settings (Website Settings)** — General site configuration (`/admin/globals/settings`)
  - **Site Name** — Name shown in browser tabs
  - **Site Description** — Default meta description for SEO
  - **Favicon** — Site favicon (.ico file)
  - **Social Links** — Facebook, Twitter, Instagram, etc.
  - **Contact Information** — Email, phone, address

### Technical & Analytics
- **Analytics** — Analytics service configuration (`/admin/globals/analytics`)
  - Google Analytics ID
  - Tracking settings
  - Privacy options

- **Auth Settings** — Authentication configuration (`/admin/globals/auth-settings`)
  - OAuth provider settings
  - Login security options
  - Session configuration

- **Notification Settings** — Email and SMS settings (`/admin/globals/notification-settings`)
  - Email template defaults
  - SMS provider configuration
  - Notification preferences

- **Media Hub** — Media storage and CDN (`/admin/globals/media-hub`)
  - Media storage location
  - CDN configuration
  - Image optimization settings

## How to Edit Globals

1. Go to **Admin → Globals** or navigate to `/admin/globals`
2. Click the global you want to edit (e.g., Theme, Header, Footer)
3. Make your changes
4. Click **Save** — changes apply immediately site-wide

## Important Notes

- **Single Configuration** — Each global has only one version (no drafts)
- **Site-Wide Impact** — Changes immediately affect your entire website
- **No Approval Needed** — Unlike collections, global edits apply instantly (unless using AI proposals)
- **Relationship Fields** — Many globals contain references to collections (e.g., Header links to Pages)

## Example: Changing Favicon

**Location:** `/admin/globals/settings`

1. Navigate to Website Settings
2. Find the "Favicon" upload field
3. Click "Upload New Favicon"
4. Select a .ico file
5. Save

The favicon appears on all pages in the browser tab.

## Example: Updating Header Navigation

**Location:** `/admin/globals/header`

1. Navigate to Header global
2. Edit navigation menu items
3. Add/remove links
4. Update logo or buttons
5. Save

Changes appear in the header immediately.
