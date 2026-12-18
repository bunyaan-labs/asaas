# Lesson 19: Custom Footer Component

Create a custom footer for your clinic website using the Asaas SDK's footer system.

## Learning Objectives

- Create Server and Client footer components
- Display clinic contact information and hours
- Add social media links
- Include newsletter signup form
- Build responsive footer columns

## Prerequisites

- Completed [Lesson 18: Custom Header](./18-custom-header.md)
- Understanding of React Server/Client components

## Overview

Like headers, Asaas footers use a split architecture:

- **Server Component**: Fetches footer config, navigation, settings
- **Client Component**: Handles forms and interactivity

## Step 1: Create the Footer Server Component

```tsx
// src/components/Footer/FooterServer.tsx
import { asaasServer } from '@bunyaan/asaas/server'
import { FooterClient } from './FooterClient'

export async function FooterServer() {
  // Fetch footer data from Asaas
  const footerData = await asaasServer.footer()
  
  // Get website settings for contact info
  const payload = await asaasServer.getPayload()
  const settings = await payload.findGlobal({ slug: 'settings' })
  
  return (
    <FooterClient
      logo={footerData.logo}
      navigation={footerData.navigation}
      socialLinks={footerData.socialLinks}
      siteName={settings.identity?.siteName || 'Clinic'}
      tagline={settings.identity?.tagline}
      contact={{
        address: settings.contact?.address,
        phone: settings.contact?.phone,
        email: settings.contact?.email,
      }}
      hours={settings.contact?.businessHours}
      copyright={footerData.copyright}
      showNewsletter={true}
    />
  )
}
```

## Step 2: Create the Footer Client Component

```tsx
// src/components/Footer/FooterClient.tsx
'use client'

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'

import './Footer.css'

interface NavColumn {
  title: string
  links: Array<{
    label: string
    href: string
  }>
}

interface SocialLink {
  platform: string
  url: string
}

interface ContactInfo {
  address?: string
  phone?: string
  email?: string
}

interface BusinessHours {
  weekdays?: string
  saturday?: string
  sunday?: string
}

interface FooterClientProps {
  logo?: {
    url: string
    alt?: string
  }
  navigation: NavColumn[]
  socialLinks?: SocialLink[]
  siteName: string
  tagline?: string
  contact?: ContactInfo
  hours?: BusinessHours
  copyright?: string
  showNewsletter?: boolean
}

export function FooterClient({
  logo,
  navigation,
  socialLinks,
  siteName,
  tagline,
  contact,
  hours,
  copyright,
  showNewsletter = true,
}: FooterClientProps) {
  const [email, setEmail] = useState('')
  const [subscribeStatus, setSubscribeStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [errorMessage, setErrorMessage] = useState('')

  const currentYear = new Date().getFullYear()

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!email) return
    
    setSubscribeStatus('loading')
    
    try {
      const res = await fetch('/api/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.message || 'Subscription failed')
      }
      
      setSubscribeStatus('success')
      setEmail('')
    } catch (error) {
      setSubscribeStatus('error')
      setErrorMessage(error instanceof Error ? error.message : 'Something went wrong')
    }
  }

  const getSocialIcon = (platform: string) => {
    const icons: Record<string, string> = {
      facebook: '📘',
      twitter: '🐦',
      instagram: '📷',
      linkedin: '💼',
      youtube: '📺',
      tiktok: '🎵',
    }
    return icons[platform.toLowerCase()] || '🔗'
  }

  return (
    <footer className="footer">
      {/* Newsletter Section */}
      {showNewsletter && (
        <div className="footer-newsletter">
          <div className="container">
            <div className="newsletter-content">
              <div className="newsletter-text">
                <h3>Stay Updated</h3>
                <p>Subscribe to our newsletter for health tips and clinic updates.</p>
              </div>
              <form onSubmit={handleSubscribe} className="newsletter-form">
                <div className="newsletter-input-group">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email"
                    required
                    disabled={subscribeStatus === 'loading'}
                  />
                  <button 
                    type="submit" 
                    disabled={subscribeStatus === 'loading'}
                  >
                    {subscribeStatus === 'loading' ? 'Subscribing...' : 'Subscribe'}
                  </button>
                </div>
                {subscribeStatus === 'success' && (
                  <p className="newsletter-success">
                    ✓ Thank you for subscribing!
                  </p>
                )}
                {subscribeStatus === 'error' && (
                  <p className="newsletter-error">
                    {errorMessage}
                  </p>
                )}
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Main Footer */}
      <div className="footer-main">
        <div className="container">
          <div className="footer-grid">
            {/* Brand Column */}
            <div className="footer-brand">
              {logo?.url ? (
                <Image
                  src={logo.url}
                  alt={logo.alt || siteName}
                  width={150}
                  height={50}
                  className="footer-logo"
                />
              ) : (
                <span className="footer-logo-text">{siteName}</span>
              )}
              
              {tagline && <p className="footer-tagline">{tagline}</p>}
              
              {/* Contact Info */}
              {contact && (
                <div className="footer-contact">
                  {contact.address && (
                    <p className="contact-item">
                      <span className="contact-icon">📍</span>
                      {contact.address}
                    </p>
                  )}
                  {contact.phone && (
                    <p className="contact-item">
                      <span className="contact-icon">📞</span>
                      <a href={`tel:${contact.phone}`}>{contact.phone}</a>
                    </p>
                  )}
                  {contact.email && (
                    <p className="contact-item">
                      <span className="contact-icon">✉️</span>
                      <a href={`mailto:${contact.email}`}>{contact.email}</a>
                    </p>
                  )}
                </div>
              )}
              
              {/* Social Links */}
              {socialLinks && socialLinks.length > 0 && (
                <div className="footer-social">
                  {socialLinks.map((social, index) => (
                    <a
                      key={index}
                      href={social.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="social-link"
                      aria-label={social.platform}
                    >
                      {getSocialIcon(social.platform)}
                    </a>
                  ))}
                </div>
              )}
            </div>

            {/* Navigation Columns */}
            {navigation.map((column, index) => (
              <div key={index} className="footer-nav-column">
                <h4 className="footer-nav-title">{column.title}</h4>
                <ul className="footer-nav-list">
                  {column.links.map((link, linkIndex) => (
                    <li key={linkIndex}>
                      <Link href={link.href} className="footer-nav-link">
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}

            {/* Business Hours */}
            {hours && (
              <div className="footer-hours">
                <h4 className="footer-nav-title">Opening Hours</h4>
                <ul className="hours-list">
                  {hours.weekdays && (
                    <li>
                      <span className="hours-day">Mon - Fri</span>
                      <span className="hours-time">{hours.weekdays}</span>
                    </li>
                  )}
                  {hours.saturday && (
                    <li>
                      <span className="hours-day">Saturday</span>
                      <span className="hours-time">{hours.saturday}</span>
                    </li>
                  )}
                  {hours.sunday && (
                    <li>
                      <span className="hours-day">Sunday</span>
                      <span className="hours-time">{hours.sunday}</span>
                    </li>
                  )}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Footer Bottom */}
      <div className="footer-bottom">
        <div className="container">
          <div className="footer-bottom-content">
            <p className="copyright">
              {copyright || `© ${currentYear} ${siteName}. All rights reserved.`}
            </p>
            <nav className="footer-legal">
              <Link href="/privacy">Privacy Policy</Link>
              <Link href="/terms">Terms of Service</Link>
              <Link href="/cookies">Cookie Policy</Link>
            </nav>
          </div>
        </div>
      </div>
    </footer>
  )
}
```

## Step 3: Add Footer Styles

```css
/* src/components/Footer/Footer.css */

.footer {
  background: var(--color-background-dark, #1a1a2e);
  color: var(--color-text-light, #e5e5e5);
}

/* Newsletter Section */
.footer-newsletter {
  background: var(--color-primary, #0066cc);
  padding: 3rem 0;
}

.newsletter-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 2rem;
  flex-wrap: wrap;
}

.newsletter-text h3 {
  color: white;
  font-size: 1.5rem;
  margin: 0 0 0.5rem 0;
}

.newsletter-text p {
  color: rgba(255, 255, 255, 0.9);
  margin: 0;
}

.newsletter-form {
  flex: 1;
  max-width: 450px;
}

.newsletter-input-group {
  display: flex;
  gap: 0.5rem;
}

.newsletter-input-group input {
  flex: 1;
  padding: 0.875rem 1rem;
  border: none;
  border-radius: 6px;
  font-size: 1rem;
}

.newsletter-input-group button {
  background: var(--color-background-dark, #1a1a2e);
  color: white;
  padding: 0.875rem 1.5rem;
  border: none;
  border-radius: 6px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.2s;
  white-space: nowrap;
}

.newsletter-input-group button:hover:not(:disabled) {
  background: #2a2a4e;
}

.newsletter-input-group button:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

.newsletter-success {
  color: #90EE90;
  margin-top: 0.5rem;
  font-size: 0.875rem;
}

.newsletter-error {
  color: #FFB6C1;
  margin-top: 0.5rem;
  font-size: 0.875rem;
}

/* Main Footer */
.footer-main {
  padding: 4rem 0;
}

.footer-grid {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr 1fr;
  gap: 3rem;
}

/* Brand Column */
.footer-brand {
  max-width: 300px;
}

.footer-logo {
  margin-bottom: 1rem;
}

.footer-logo-text {
  font-size: 1.5rem;
  font-weight: 700;
  color: white;
  display: block;
  margin-bottom: 1rem;
}

.footer-tagline {
  color: rgba(255, 255, 255, 0.7);
  margin-bottom: 1.5rem;
  line-height: 1.6;
}

.footer-contact {
  margin-bottom: 1.5rem;
}

.contact-item {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  margin-bottom: 0.75rem;
  color: rgba(255, 255, 255, 0.8);
  font-size: 0.9rem;
}

.contact-icon {
  flex-shrink: 0;
}

.contact-item a {
  color: inherit;
  text-decoration: none;
}

.contact-item a:hover {
  color: white;
  text-decoration: underline;
}

/* Social Links */
.footer-social {
  display: flex;
  gap: 0.75rem;
}

.social-link {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 50%;
  font-size: 1.25rem;
  text-decoration: none;
  transition: background-color 0.2s;
}

.social-link:hover {
  background: var(--color-primary, #0066cc);
}

/* Navigation Columns */
.footer-nav-column {
  min-width: 150px;
}

.footer-nav-title {
  color: white;
  font-size: 1rem;
  font-weight: 600;
  margin: 0 0 1.25rem 0;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.footer-nav-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.footer-nav-list li {
  margin-bottom: 0.75rem;
}

.footer-nav-link {
  color: rgba(255, 255, 255, 0.7);
  text-decoration: none;
  font-size: 0.9rem;
  transition: color 0.2s;
}

.footer-nav-link:hover {
  color: white;
}

/* Business Hours */
.footer-hours {
  min-width: 180px;
}

.hours-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.hours-list li {
  display: flex;
  justify-content: space-between;
  margin-bottom: 0.75rem;
  font-size: 0.9rem;
}

.hours-day {
  color: rgba(255, 255, 255, 0.7);
}

.hours-time {
  color: white;
  font-weight: 500;
}

/* Footer Bottom */
.footer-bottom {
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  padding: 1.5rem 0;
}

.footer-bottom-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 1rem;
}

.copyright {
  color: rgba(255, 255, 255, 0.6);
  font-size: 0.875rem;
  margin: 0;
}

.footer-legal {
  display: flex;
  gap: 1.5rem;
}

.footer-legal a {
  color: rgba(255, 255, 255, 0.6);
  text-decoration: none;
  font-size: 0.875rem;
}

.footer-legal a:hover {
  color: white;
}

/* Responsive */
@media (max-width: 992px) {
  .footer-grid {
    grid-template-columns: 1fr 1fr;
  }
  
  .footer-brand {
    grid-column: 1 / -1;
    max-width: none;
    text-align: center;
  }
  
  .footer-contact {
    display: inline-block;
    text-align: left;
  }
  
  .footer-social {
    justify-content: center;
  }
}

@media (max-width: 600px) {
  .newsletter-content {
    flex-direction: column;
    text-align: center;
  }
  
  .newsletter-form {
    width: 100%;
    max-width: none;
  }
  
  .newsletter-input-group {
    flex-direction: column;
  }
  
  .footer-grid {
    grid-template-columns: 1fr;
    text-align: center;
  }
  
  .footer-nav-column,
  .footer-hours {
    min-width: auto;
  }
  
  .hours-list li {
    justify-content: center;
    gap: 1rem;
  }
  
  .footer-bottom-content {
    flex-direction: column;
    text-align: center;
  }
  
  .footer-legal {
    flex-wrap: wrap;
    justify-content: center;
  }
}

/* Container */
.container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 1rem;
}
```

## Step 4: Register the Custom Footer

Register your footer with Asaas:

```typescript
// src/asaas.config.ts
import { defineAsaasConfig } from '@bunyaan/asaas'
import { HeaderServer } from './components/Header/HeaderServer'
import { FooterServer } from './components/Footer/FooterServer'

export default defineAsaasConfig({
  // ... other config
  components: {
    header: HeaderServer,
    footer: FooterServer,
  },
})
```

Or add directly to the layout:

```tsx
// src/app/(app)/layout.tsx
import { HeaderServer } from '@/components/Header/HeaderServer'
import { FooterServer } from '@/components/Footer/FooterServer'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <HeaderServer />
      <main>{children}</main>
      <FooterServer />
    </>
  )
}
```

## Step 5: Configure Footer in Admin

Set up the footer content in the admin panel:

1. Go to **Globals** → **Footer**
2. Add navigation columns:

**Column 1: Services**
- General Medicine → `/services/general-medicine`
- Dental Care → `/services/dental`
- Pediatrics → `/services/pediatrics`
- Lab Tests → `/services/lab`

**Column 2: Patient Portal**
- Book Appointment → `/book`
- My Reports → `/account/reports`
- My Prescriptions → `/account/prescriptions`
- Payment History → `/account/payments`

**Column 3: About**
- Our Team → `/about/team`
- Facilities → `/about/facilities`
- Careers → `/careers`
- Contact Us → `/contact`

3. Add social links:
- Facebook: `https://facebook.com/yourclinic`
- Instagram: `https://instagram.com/yourclinic`
- Twitter: `https://twitter.com/yourclinic`

4. Set copyright text (optional):
- `© 2024 HealthFirst Clinic. Your health, our priority.`

5. Save changes

## Step 6: Configure Business Hours in Settings

1. Go to **Globals** → **Settings**
2. Find the **Contact** section
3. Add business hours:
   - Weekdays: `8:00 AM - 6:00 PM`
   - Saturday: `9:00 AM - 2:00 PM`
   - Sunday: `Closed`

## Customization Options

### Add a Map Embed

```tsx
// In FooterClient, add before closing footer-brand div:
{contact?.address && (
  <div className="footer-map">
    <iframe
      src={`https://maps.google.com/maps?q=${encodeURIComponent(contact.address)}&output=embed`}
      width="100%"
      height="150"
      style={{ border: 0, borderRadius: '8px' }}
      loading="lazy"
      referrerPolicy="no-referrer-when-downgrade"
    />
  </div>
)}
```

### Add Certifications/Badges

```tsx
// In footer-brand:
<div className="footer-certifications">
  <Image src="/badges/hipaa.png" alt="HIPAA Compliant" width={60} height={60} />
  <Image src="/badges/jci.png" alt="JCI Accredited" width={60} height={60} />
</div>
```

### Add Payment Icons

```tsx
// In footer-bottom:
<div className="payment-methods">
  <span>We Accept:</span>
  <Image src="/payments/visa.svg" alt="Visa" width={40} height={25} />
  <Image src="/payments/mastercard.svg" alt="Mastercard" width={40} height={25} />
  <Image src="/payments/paypal.svg" alt="PayPal" width={40} height={25} />
</div>
```

## Summary

You've created:

- ✅ Server component for data fetching
- ✅ Client component with newsletter form
- ✅ Multiple navigation columns
- ✅ Contact information display
- ✅ Business hours section
- ✅ Social media links
- ✅ Responsive design for all devices

## What's Next?

Congratulations! You've completed the core tutorial lessons. In [Lesson 20: Launch Checklist](./20-launch.md), you'll review everything needed to deploy your clinic website.

---

**Checkpoint**: View your website footer and ensure all sections display correctly on both desktop and mobile.
