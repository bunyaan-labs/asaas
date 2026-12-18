← [Back to Documentation](../README.md)

---

# Lesson 3: Create Pages

Let's build the main pages for our clinic website.

## Plan Our Pages

| Page | Slug | Purpose |
|------|------|---------|
| Home | `/` | Landing page with hero and overview |
| About | `/about` | Clinic info and team |
| Contact | `/contact` | Contact form and location |

## Edit the Home Page

1. Go to `/admin` → **Collections** → **Pages**
2. Click on the **Home** page (created by seeding)
3. Clear the existing layout blocks
4. Add these blocks:

### Hero Block

1. Click **Add Block** → **Hero Carousel**
2. Configure:
   - **Title**: "Bright Smile Clinic"
   - **Subtitle**: "Quality dental care for the whole family"
   - **Background**: Upload a clinic image
   - **CTA Button**: "Book Appointment" → `/booking`

### Content Block

1. Add **Content Block**
2. Configure:
   - **Title**: "Welcome to Our Clinic"
   - **Content**: Write a brief welcome message
   - Check **Alternate Background** for contrast

### Services Overview Block

1. Add **Services Grid Block**
2. Configure:
   - **Title**: "Our Services"
   - **Limit**: 6
   - **Link**: "View All" → `/services`

### Call to Action Block

1. Add **CTA Block**
2. Configure:
   - **Title**: "Ready to book your appointment?"
   - **Button**: "Book Now" → `/booking`

3. Click **Save** then set **Status** to **Published**

## Create the About Page

1. Click **Create New** in Pages
2. Configure:
   - **Title**: "About Us"
   - **Slug**: `about`

3. Add blocks:

### Hero Block
- **Title**: "About Bright Smile Clinic"
- **Subtitle**: "Caring for your smile since 2010"

### Content Block
- **Title**: "Our Story"
- **Content**: Write about the clinic's history

### Team Section (Content Block)
- **Title**: "Meet Our Team"
- **Content**: Brief intro to the team

4. Set **Status** to **Published** and save

## Create the Contact Page

1. Click **Create New** in Pages
2. Configure:
   - **Title**: "Contact Us"
   - **Slug**: `contact`

3. Add blocks:

### Hero Block
- **Title**: "Get in Touch"
- **Subtitle**: "We're here to help"

### Contact Form Block
1. Add **Contact Form Block**
2. Configure:
   - **Title**: "Send us a message"
   - Enable fields: Name, Email, Phone, Message

### Map Block (if available)
- Or add a **Content Block** with your address

4. Set **Status** to **Published** and save

## Update Navigation

1. Go to **Globals** → **Header**
2. Add navigation links:

| Label | Link Type | Page/URL |
|-------|-----------|----------|
| Home | Internal | Home page |
| About | Internal | About page |
| Services | Internal | Services page |
| Contact | Internal | Contact page |
| Book Now | Internal | Booking page |

3. Style "Book Now" as a button (if option available)
4. Save

## Update Footer

1. Go to **Globals** → **Footer**
2. Add sections:
   - **Quick Links**: Home, About, Services, Contact
   - **Contact Info**: Address, phone, email
   - **Social Links**: Add social media URLs
3. Update **Copyright**: "© 2024 Bright Smile Clinic"
4. Save

## Test Your Pages

Visit each page in the browser:
- [http://localhost:3030](http://localhost:3030) — Home
- [http://localhost:3030/about](http://localhost:3030/about) — About
- [http://localhost:3030/contact](http://localhost:3030/contact) — Contact

Verify:
- ✅ All pages load correctly
- ✅ Navigation works
- ✅ Blocks display properly
- ✅ Footer appears on all pages

## SEO Configuration

For each page, expand the **SEO** tab:
- **Meta Title**: "About Us | Bright Smile Clinic"
- **Meta Description**: Write a compelling description
- **Meta Image**: Upload a sharing image

## What We've Done

✅ Created Home page with multiple blocks  
✅ Created About page  
✅ Created Contact page  
✅ Configured navigation  
✅ Set up footer  
✅ Added SEO metadata

## Next Step

Let's add multi-language support so users can browse in English, Arabic, or Italian.

→ [Lesson 4: Add Multiple Languages](./04-locale.md)

---

← [Back to Documentation](../README.md)
