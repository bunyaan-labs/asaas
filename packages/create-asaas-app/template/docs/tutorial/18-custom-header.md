# Lesson 18: Custom Header Component

Create a custom header for your clinic website using Asaas SDK's header system.

## Learning Objectives

- Understand the Asaas header architecture
- Create Server and Client header components
- Access global settings and navigation data
- Register a custom header with Asaas

## Prerequisites

- Completed previous lessons
- Understanding of React Server/Client components
- Familiarity with Next.js App Router

## Overview

Asaas uses a split architecture for headers:

- **Server Component**: Fetches data (navigation, settings, user)
- **Client Component**: Handles interactivity (mobile menu, dropdowns)

This pattern provides:
- Optimal performance (data fetched on server)
- Full interactivity (client-side state)
- SEO-friendly markup

## Step 1: Create the Header Server Component

The server component fetches all necessary data:

```tsx
// src/components/Header/HeaderServer.tsx
import { asaasServer } from '@bunyaan/asaas/server'
import { HeaderClient } from './HeaderClient'

export async function HeaderServer() {
  // Fetch header data using Asaas server utilities
  const headerData = await asaasServer.header()
  
  // Get current user for personalization
  const user = await asaasServer.auth.getCurrentUser()
  
  // Get website settings
  const payload = await asaasServer.getPayload()
  const settings = await payload.findGlobal({ slug: 'settings' })
  
  return (
    <HeaderClient
      logo={headerData.logo}
      navigation={headerData.navigation}
      cta={headerData.cta}
      user={user}
      siteName={settings.identity?.siteName}
      phone={settings.contact?.phone}
      showTopBar={true}
    />
  )
}
```

## Step 2: Create the Header Client Component

The client component handles all interactivity:

```tsx
// src/components/Header/HeaderClient.tsx
'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { useAsaas } from '@bunyaan/asaas/client'

import './Header.css'

interface NavItem {
  label: string
  href?: string
  children?: NavItem[]
}

interface HeaderClientProps {
  logo?: {
    url: string
    alt?: string
    width?: number
    height?: number
  }
  navigation: NavItem[]
  cta?: {
    label: string
    href: string
  }
  user?: {
    id: string
    firstName?: string
    email: string
  } | null
  siteName?: string
  phone?: string
  showTopBar?: boolean
}

export function HeaderClient({
  logo,
  navigation,
  cta,
  user,
  siteName = 'Clinic',
  phone,
  showTopBar = true,
}: HeaderClientProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const pathname = usePathname()
  const { cart } = useAsaas()

  // Close mobile menu on route change
  useEffect(() => {
    setMobileMenuOpen(false)
  }, [pathname])

  // Handle scroll effect
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20)
    }
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  // Prevent body scroll when mobile menu is open
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
  }, [mobileMenuOpen])

  return (
    <>
      {/* Top Bar */}
      {showTopBar && (
        <div className="header-top-bar">
          <div className="container">
            <div className="top-bar-content">
              {phone && (
                <a href={`tel:${phone}`} className="top-bar-phone">
                  📞 {phone}
                </a>
              )}
              <div className="top-bar-actions">
                {user ? (
                  <Link href="/account" className="top-bar-link">
                    My Account
                  </Link>
                ) : (
                  <>
                    <Link href="/login" className="top-bar-link">
                      Login
                    </Link>
                    <Link href="/register" className="top-bar-link">
                      Register
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Header */}
      <header className={`header ${scrolled ? 'header--scrolled' : ''}`}>
        <div className="container">
          <div className="header-inner">
            {/* Logo */}
            <Link href="/" className="header-logo">
              {logo?.url ? (
                <Image
                  src={logo.url}
                  alt={logo.alt || siteName}
                  width={logo.width || 150}
                  height={logo.height || 50}
                  priority
                />
              ) : (
                <span className="header-logo-text">{siteName}</span>
              )}
            </Link>

            {/* Desktop Navigation */}
            <nav className="header-nav desktop-only">
              <ul className="nav-list">
                {navigation.map((item, index) => (
                  <NavItem key={index} item={item} pathname={pathname} />
                ))}
              </ul>
            </nav>

            {/* Header Actions */}
            <div className="header-actions">
              {/* Cart (if e-commerce enabled) */}
              {cart && (
                <Link href="/cart" className="header-cart">
                  🛒
                  {cart.items?.length > 0 && (
                    <span className="cart-count">{cart.items.length}</span>
                  )}
                </Link>
              )}

              {/* CTA Button */}
              {cta && (
                <Link href={cta.href} className="header-cta desktop-only">
                  {cta.label}
                </Link>
              )}

              {/* Mobile Menu Toggle */}
              <button
                className="mobile-menu-toggle mobile-only"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={mobileMenuOpen}
              >
                <span className={`hamburger ${mobileMenuOpen ? 'open' : ''}`}>
                  <span></span>
                  <span></span>
                  <span></span>
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Menu */}
        <div className={`mobile-menu ${mobileMenuOpen ? 'open' : ''}`}>
          <nav className="mobile-nav">
            <ul className="mobile-nav-list">
              {navigation.map((item, index) => (
                <MobileNavItem key={index} item={item} pathname={pathname} />
              ))}
            </ul>
            
            {cta && (
              <Link href={cta.href} className="mobile-cta">
                {cta.label}
              </Link>
            )}
            
            <div className="mobile-auth">
              {user ? (
                <>
                  <p className="mobile-greeting">
                    Hello, {user.firstName || 'Patient'}
                  </p>
                  <Link href="/account">My Account</Link>
                  <Link href="/logout">Logout</Link>
                </>
              ) : (
                <>
                  <Link href="/login">Login</Link>
                  <Link href="/register">Register</Link>
                </>
              )}
            </div>
          </nav>
        </div>
      </header>

      {/* Overlay */}
      {mobileMenuOpen && (
        <div
          className="mobile-overlay"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}
    </>
  )
}

// Desktop Nav Item with dropdown support
function NavItem({ item, pathname }: { item: NavItem; pathname: string }) {
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const hasChildren = item.children && item.children.length > 0
  const isActive = item.href === pathname

  if (hasChildren) {
    return (
      <li
        className="nav-item has-dropdown"
        onMouseEnter={() => setDropdownOpen(true)}
        onMouseLeave={() => setDropdownOpen(false)}
      >
        <button
          className="nav-link"
          aria-expanded={dropdownOpen}
          aria-haspopup="true"
        >
          {item.label}
          <span className="dropdown-arrow">▼</span>
        </button>
        <ul className={`dropdown ${dropdownOpen ? 'open' : ''}`}>
          {item.children!.map((child, index) => (
            <li key={index}>
              <Link href={child.href || '#'} className="dropdown-link">
                {child.label}
              </Link>
            </li>
          ))}
        </ul>
      </li>
    )
  }

  return (
    <li className="nav-item">
      <Link
        href={item.href || '#'}
        className={`nav-link ${isActive ? 'active' : ''}`}
      >
        {item.label}
      </Link>
    </li>
  )
}

// Mobile Nav Item with accordion
function MobileNavItem({ item, pathname }: { item: NavItem; pathname: string }) {
  const [expanded, setExpanded] = useState(false)
  const hasChildren = item.children && item.children.length > 0

  if (hasChildren) {
    return (
      <li className="mobile-nav-item">
        <button
          className="mobile-nav-link"
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
        >
          {item.label}
          <span className={`expand-icon ${expanded ? 'expanded' : ''}`}>+</span>
        </button>
        {expanded && (
          <ul className="mobile-submenu">
            {item.children!.map((child, index) => (
              <li key={index}>
                <Link href={child.href || '#'} className="mobile-submenu-link">
                  {child.label}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </li>
    )
  }

  return (
    <li className="mobile-nav-item">
      <Link href={item.href || '#'} className="mobile-nav-link">
        {item.label}
      </Link>
    </li>
  )
}
```

## Step 3: Add Header Styles

```css
/* src/components/Header/Header.css */

/* Top Bar */
.header-top-bar {
  background: var(--color-primary-dark, #004d99);
  color: white;
  font-size: 0.875rem;
  padding: 0.5rem 0;
}

.top-bar-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.top-bar-phone {
  color: white;
  text-decoration: none;
}

.top-bar-actions {
  display: flex;
  gap: 1rem;
}

.top-bar-link {
  color: white;
  text-decoration: none;
  opacity: 0.9;
}

.top-bar-link:hover {
  opacity: 1;
}

/* Main Header */
.header {
  background: white;
  position: sticky;
  top: 0;
  z-index: 100;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
  transition: box-shadow 0.3s ease;
}

.header--scrolled {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.header-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem 0;
  gap: 2rem;
}

/* Logo */
.header-logo {
  flex-shrink: 0;
}

.header-logo-text {
  font-size: 1.5rem;
  font-weight: 700;
  color: var(--color-primary, #0066cc);
}

/* Desktop Navigation */
.header-nav {
  flex: 1;
}

.nav-list {
  display: flex;
  list-style: none;
  margin: 0;
  padding: 0;
  gap: 0.5rem;
}

.nav-item {
  position: relative;
}

.nav-link {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.5rem 1rem;
  color: var(--color-text, #333);
  text-decoration: none;
  font-weight: 500;
  border-radius: 4px;
  transition: background-color 0.2s;
  border: none;
  background: none;
  cursor: pointer;
  font-size: 1rem;
}

.nav-link:hover,
.nav-link.active {
  background: var(--color-primary-light, #e6f0ff);
  color: var(--color-primary, #0066cc);
}

.dropdown-arrow {
  font-size: 0.625rem;
  transition: transform 0.2s;
}

.has-dropdown:hover .dropdown-arrow {
  transform: rotate(180deg);
}

/* Dropdown */
.dropdown {
  position: absolute;
  top: 100%;
  left: 0;
  min-width: 200px;
  background: white;
  border-radius: 8px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
  opacity: 0;
  visibility: hidden;
  transform: translateY(-10px);
  transition: all 0.2s ease;
  list-style: none;
  margin: 0;
  padding: 0.5rem;
}

.dropdown.open {
  opacity: 1;
  visibility: visible;
  transform: translateY(0);
}

.dropdown-link {
  display: block;
  padding: 0.75rem 1rem;
  color: var(--color-text, #333);
  text-decoration: none;
  border-radius: 4px;
}

.dropdown-link:hover {
  background: var(--color-primary-light, #e6f0ff);
  color: var(--color-primary, #0066cc);
}

/* Header Actions */
.header-actions {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.header-cart {
  position: relative;
  font-size: 1.25rem;
  text-decoration: none;
}

.cart-count {
  position: absolute;
  top: -8px;
  right: -8px;
  background: var(--color-primary, #0066cc);
  color: white;
  font-size: 0.75rem;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.header-cta {
  background: var(--color-primary, #0066cc);
  color: white;
  padding: 0.75rem 1.5rem;
  border-radius: 6px;
  text-decoration: none;
  font-weight: 600;
  transition: background-color 0.2s;
}

.header-cta:hover {
  background: var(--color-primary-dark, #004d99);
}

/* Mobile Menu Toggle */
.mobile-menu-toggle {
  display: none;
  background: none;
  border: none;
  padding: 0.5rem;
  cursor: pointer;
}

.hamburger {
  display: flex;
  flex-direction: column;
  gap: 5px;
  width: 24px;
}

.hamburger span {
  display: block;
  height: 2px;
  background: var(--color-text, #333);
  transition: all 0.3s ease;
}

.hamburger.open span:nth-child(1) {
  transform: rotate(45deg) translate(5px, 5px);
}

.hamburger.open span:nth-child(2) {
  opacity: 0;
}

.hamburger.open span:nth-child(3) {
  transform: rotate(-45deg) translate(5px, -5px);
}

/* Mobile Menu */
.mobile-menu {
  position: fixed;
  top: 0;
  right: -100%;
  width: 100%;
  max-width: 320px;
  height: 100vh;
  background: white;
  z-index: 200;
  transition: right 0.3s ease;
  overflow-y: auto;
  padding: 5rem 1.5rem 2rem;
}

.mobile-menu.open {
  right: 0;
}

.mobile-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  z-index: 150;
}

.mobile-nav-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.mobile-nav-item {
  border-bottom: 1px solid var(--color-border, #e5e5e5);
}

.mobile-nav-link {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  padding: 1rem 0;
  font-size: 1.1rem;
  color: var(--color-text, #333);
  text-decoration: none;
  background: none;
  border: none;
  cursor: pointer;
}

.expand-icon {
  font-size: 1.25rem;
  transition: transform 0.2s;
}

.expand-icon.expanded {
  transform: rotate(45deg);
}

.mobile-submenu {
  list-style: none;
  margin: 0;
  padding: 0 0 0.5rem 1rem;
}

.mobile-submenu-link {
  display: block;
  padding: 0.75rem 0;
  color: var(--color-text-muted, #666);
  text-decoration: none;
}

.mobile-cta {
  display: block;
  text-align: center;
  background: var(--color-primary, #0066cc);
  color: white;
  padding: 1rem;
  border-radius: 6px;
  margin-top: 1.5rem;
  text-decoration: none;
  font-weight: 600;
}

.mobile-auth {
  margin-top: 2rem;
  padding-top: 1.5rem;
  border-top: 1px solid var(--color-border, #e5e5e5);
}

.mobile-greeting {
  color: var(--color-text-muted, #666);
  margin-bottom: 1rem;
}

.mobile-auth a {
  display: block;
  padding: 0.75rem 0;
  color: var(--color-primary, #0066cc);
  text-decoration: none;
}

/* Responsive */
.desktop-only {
  display: flex;
}

.mobile-only {
  display: none;
}

@media (max-width: 768px) {
  .desktop-only {
    display: none;
  }
  
  .mobile-only {
    display: flex;
  }
  
  .mobile-menu-toggle {
    display: block;
  }
  
  .top-bar-phone {
    font-size: 0.75rem;
  }
  
  .top-bar-actions {
    display: none;
  }
}

/* Container */
.container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 1rem;
}
```

## Step 4: Register the Custom Header

Register your header with Asaas:

```typescript
// src/asaas.config.ts
import { defineAsaasConfig } from '@bunyaan/asaas'
import { HeaderServer } from './components/Header/HeaderServer'

export default defineAsaasConfig({
  // ... other config
  components: {
    header: HeaderServer,
  },
})
```

Or in the layout file:

```tsx
// src/app/(app)/layout.tsx
import { HeaderServer } from '@/components/Header/HeaderServer'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <HeaderServer />
      <main>{children}</main>
      {/* Footer */}
    </>
  )
}
```

## Step 5: Configure Header Navigation

Set up the navigation in the admin panel:

1. Go to **Globals** → **Header**
2. Add navigation items:
   - Home → `/`
   - Services → `/services` (with dropdown children)
   - About → `/about`
   - Contact → `/contact`
3. Set the CTA button:
   - Label: "Book Appointment"
   - Link: `/book`
4. Save changes

## Customization Tips

### Add Search to Header

```tsx
// Add to HeaderClient
const [searchOpen, setSearchOpen] = useState(false)

// In header actions:
<button className="header-search-toggle" onClick={() => setSearchOpen(true)}>
  🔍
</button>

{searchOpen && (
  <div className="header-search">
    <input 
      type="search" 
      placeholder="Search..." 
      autoFocus
    />
    <button onClick={() => setSearchOpen(false)}>✕</button>
  </div>
)}
```

### Add Language Switcher

```tsx
// In HeaderClient
const { locale, setLocale, locales } = useAsaas()

// In header:
<select 
  value={locale} 
  onChange={(e) => setLocale(e.target.value)}
  className="language-switcher"
>
  {locales.map((loc) => (
    <option key={loc.code} value={loc.code}>
      {loc.label}
    </option>
  ))}
</select>
```

## Summary

You've created:

- ✅ Server component for data fetching
- ✅ Client component for interactivity
- ✅ Responsive mobile menu
- ✅ Dropdown navigation support
- ✅ User authentication display
- ✅ Scroll effect animations

## What's Next?

In [Lesson 19: Custom Footer](./19-custom-footer.md), you'll create a matching custom footer for the clinic website.

---

**Checkpoint**: View your website and test the header navigation on both desktop and mobile devices.
