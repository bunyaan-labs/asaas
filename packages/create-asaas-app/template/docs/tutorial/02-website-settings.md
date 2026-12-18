← [Back to Documentation](../README.md)

---

# Lesson 2: Configure Website Settings

Before creating content, let's configure the core settings for our clinic website.

## Access Website Settings

1. Go to `/admin` → **Globals** → **Website Settings**

This is the central configuration hub for your site.

## Identity Tab

Set up your clinic's brand identity:

### Site Name & Logo

1. **Site Name**: Enter `Bright Smile Clinic`
   - This appears in the browser title, emails, and throughout the site

2. **Logo**: Click **Upload** and add your clinic logo
   - Recommended: PNG or SVG, transparent background
   - Size: At least 200px wide

3. **Dark Logo** (optional): Upload a light-colored version for dark mode

4. **Favicon**: Click the favicon uploader
   - Upload a square icon (512×512px recommended)
   - This appears in browser tabs

## Open Graph Tab

Configure how your site appears when shared on social media:

1. **OG Image**: Upload a sharing image
   - Recommended: 1200×630px
   - Shows when someone shares your site on Facebook, LinkedIn, etc.

2. **OG Title**: `Bright Smile Clinic - Quality Dental Care`

3. **OG Description**: 
   ```
   Expert dental care for the whole family. Book your appointment today at Bright Smile Clinic.
   ```

## Locales & Currencies Tab

### Configure Languages

1. **Languages**: Select the languages for your site:
   - ✅ English (en)
   - ✅ Arabic (ar)
   - ✅ Italian (it)

> **Note**: English will be the default (first selected). We'll add Italian translations in Lesson 4.

### Configure Currency

1. **Default Currency**: Select `GBP` (British Pounds)
   - This is your store's base currency

2. **Supported Currencies**: Select multiple currencies customers can use:
   - ✅ GBP (British Pound)
   - ✅ USD (US Dollar)
   - ✅ EUR (Euro)

3. **Currency Conversion Mode**: Select `manual`
   - For this tutorial, we'll set prices manually per currency
   - Later, you could switch to `live_api` for automatic conversion

4. **Rounding Mode**: Keep `roundTo99` (prices end in .99)

### Regional Settings

1. **Default Country**: Select `United Kingdom`
2. **Timezone**: Select `Europe/London`

## Contact Info Tab

Add your clinic's contact information:

| Field | Value |
|-------|-------|
| **Primary Phone** | `+44 20 1234 5678` |
| **Primary Email** | `info@brightsmile.com` |
| **WhatsApp Number** | `+44 7700 123456` |
| **Physical Address** | `123 Dental Street, London, W1A 1AA` |

This information will be used throughout the site and in notification emails.

## Social Media Tab

Add your clinic's social media links:

1. Click **Add Social Link**
2. Add each platform:

| Name | URL | Icon |
|------|-----|------|
| Facebook | `https://facebook.com/brightsmileclinic` | `facebook` |
| Instagram | `https://instagram.com/brightsmileclinic` | `instagram` |
| Twitter | `https://twitter.com/brightsmile` | `twitter` |

These will appear in the footer and can be used in contact pages.

## Site Status Tab

Configure feature toggles:

1. **Maintenance Mode**: Keep **unchecked** (site is live)
2. **Enable Analytics Dashboard**: ✅ Check
3. **Enable Live Visitors**: ✅ Check
4. **Enable E-commerce**: ✅ Check (needed for payments)
5. **Enable Bookings**: ✅ Check (needed for appointments)
6. **Enable Gamification**: Uncheck (not needed for clinic)

## Save Settings

Click **Save** at the bottom of the page.

## Configure Theme

Now let's set up the visual theme:

1. Go to **Globals** → **Theme**

### Colors

1. **Mode**: Select `preset`
2. **Preset**: Choose a theme that fits a medical clinic:
   - `ocean_blue` — Professional, trustworthy
   - `forest_green` — Calm, health-focused
   - Or select `custom` and set your own colors:

If using custom colors for a dental clinic:

| Color | Hex Value | Purpose |
|-------|-----------|---------|
| Primary | `#0ea5e9` | Buttons, links (sky blue) |
| Secondary | `#06b6d4` | Secondary elements (cyan) |
| Accent | `#14b8a6` | Highlights (teal) |
| Background | `#ffffff` | Page background |
| Surface | `#f8fafc` | Cards, modals |
| Text Primary | `#0f172a` | Main text |
| Text Secondary | `#64748b` | Muted text |
| Border | `#e2e8f0` | Borders |

### Typography

1. **Font Source**: Select `preset`
2. **English Font Family**: Select `Inter` (clean, modern)
3. **Arabic Font Family**: Select `Cairo` (excellent Arabic support)

For Italian, it will use the English font (Latin script).

3. Click **Save**

## Verify Configuration

Let's verify everything is set up:

1. Visit [http://localhost:3030](http://localhost:3030)
2. Check:
   - ✅ Site name appears in browser tab
   - ✅ Logo displays in header
   - ✅ Colors match your theme
   - ✅ Footer shows contact info

3. Test currency switcher (if visible in header):
   - Switch between GBP, USD, EUR
   - Prices should update (once we add services)

## What We've Done

✅ Set site name and logo  
✅ Configured favicon  
✅ Set up Open Graph for social sharing  
✅ Enabled 3 languages (EN, AR, IT)  
✅ Configured 3 currencies (GBP, USD, EUR)  
✅ Added contact information  
✅ Added social media links  
✅ Chose a professional theme  
✅ Selected appropriate fonts

## Next Step

Let's customize the pages for our clinic.

→ [Lesson 3: Create Pages](./03-pages.md)

---

← [Back to Documentation](../README.md)
