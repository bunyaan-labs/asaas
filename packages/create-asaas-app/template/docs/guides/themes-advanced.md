[← Back to Feature Guides](../README.md#-feature-guides)

---

# Advanced Theming

Configure fonts per locale, create custom theme presets, and extend the theme system.

---

## What's Covered

This guide covers advanced theming topics beyond the [basic themes guide](./themes.md):

| Topic | Description |
|-------|-------------|
| [Fonts Per Locale](#fonts-per-locale) | Configure different fonts for Arabic, English, etc. |
| [Custom Theme Presets](#custom-theme-presets) | Create new theme presets in code |
| [Theme Palettes in Code](#theme-palettes-in-code) | Programmatically access and modify themes |
| [CSS Variables Reference](#css-variables-reference) | Complete list of theme tokens |
| [Adding Custom Tokens](#adding-custom-tokens) | Extend the theme system |

---

## Fonts Per Locale

Asaas supports configuring different fonts for each locale. This is essential for proper typography in multi-language sites, especially when mixing Latin scripts (English, French) with Arabic/Hebrew scripts.

### Admin Panel Configuration

1. Go to **Admin → Globals → Theme**
2. Scroll to **Typography** section
3. Configure fonts per language:
   - **English Font Family** — For Latin scripts
   - **Arabic Font Family** — For RTL Arabic script
   - Additional locale fonts appear if you have more locales configured

### Available Font Presets

**Latin Fonts (English, French, etc.):**
| Font | Value |
|------|-------|
| Arial | `Arial, system-ui, sans-serif` |
| Helvetica | `Helvetica, Arial, system-ui, sans-serif` |
| Inter | `"Inter", system-ui, -apple-system, sans-serif` |
| Roboto | `"Roboto", system-ui, -apple-system, sans-serif` |
| Poppins | `Poppins, system-ui, sans-serif` |
| Times New Roman | `"Times New Roman", Times, serif` |
| Georgia | `Georgia, serif` |
| Calibri | `Calibri, Arial, system-ui, sans-serif` |

**Arabic Fonts:**
| Font | Value |
|------|-------|
| Arabic | `Arial, system-ui, sans-serif` |
| Cairo | `Cairo, sans-serif` |
| Almarai | `Almarai, sans-serif` |
| Amiri | `Amiri, serif` |
| Noto Naskh Arabic | `"Noto Naskh Arabic", serif` |
| Noto Kufi Arabic | `"Noto Kufi Arabic", sans-serif` |
| Dubai | `Dubai, Tahoma, Arial, system-ui, sans-serif` |
| Traditional Arabic | `Traditional Arabic, Tahoma, Arial, system-ui, sans-serif` |
| Vazirmatn | `"Vazirmatn", Tahoma, Arial, system-ui, sans-serif` |

### Code Configuration

Configure fonts programmatically:

```typescript
// payload.config.ts
asaasPlugin({
  theme: {
    fonts: {
      english: '"Inter", system-ui, sans-serif',
      arabic: 'Cairo, sans-serif',
      // Add more locales as needed
      french: '"Inter", system-ui, sans-serif',
      german: '"Inter", system-ui, sans-serif',
    },
  },
})
```

### Register Custom Locales with Fonts

When adding new locales, you can specify their font family:

```typescript
import { registerLocales } from '@bunyaan/asaas/core'

registerLocales([
  {
    code: 'it',
    label: 'Italian',
    rtl: false,
    // Will use Latin fonts
  },
  {
    code: 'fa',
    label: 'Persian',
    rtl: true,
    // Will use Arabic/RTL fonts
  },
])
```

### How Font Selection Works

1. Asaas detects the current locale
2. Checks if the locale is RTL or LTR
3. Applies the appropriate font family from Theme Settings
4. Falls back to system fonts if not configured

```typescript
// Automatic font resolution
// en, fr, de, it → englishFontFamily
// ar → arabicFontFamily  
// fa → arabicFontFamily (RTL locales use Arabic fonts)
// Custom locales → {locale}FontFamily if configured
```

---

## Custom Theme Presets

Asaas includes several theme presets. You can create your own.

### Built-in Presets

| Preset | Description |
|--------|-------------|
| `default` | Neutral grays with blue primary |
| `ocean-breeze` | Cool blues and teals |
| `watermelon` | Pink and green |
| `forest` | Earthy greens |
| `sunset` | Warm oranges and purples |
| `midnight` | Deep purples and blues |

### Create a Theme Preset in Code

```typescript
// src/theme/presets/coral-reef.ts
import type { ThemePreset } from '@bunyaan/asaas/theme'

export const coralReefPreset: ThemePreset = {
  name: 'coral-reef',
  label: { en: 'Coral Reef', ar: 'الشعاب المرجانية' },
  
  light: {
    background: '#fefdfb',
    foreground: '#1a1a1a',
    primary: '#ff6b6b',
    primaryForeground: '#ffffff',
    secondary: '#4ecdc4',
    secondaryForeground: '#ffffff',
    accent: '#ffe66d',
    accentForeground: '#1a1a1a',
    card: '#ffffff',
    cardForeground: '#1a1a1a',
    muted: '#f5f5f5',
    mutedForeground: '#737373',
    border: '#e5e5e5',
    destructive: '#ef4444',
    destructiveForeground: '#ffffff',
  },
  
  dark: {
    background: '#1a1a2e',
    foreground: '#fefdfb',
    primary: '#ff6b6b',
    primaryForeground: '#ffffff',
    secondary: '#4ecdc4',
    secondaryForeground: '#ffffff',
    accent: '#ffe66d',
    accentForeground: '#1a1a1a',
    card: '#252542',
    cardForeground: '#fefdfb',
    muted: '#2a2a4a',
    mutedForeground: '#a1a1a1',
    border: '#3a3a5a',
    destructive: '#ef4444',
    destructiveForeground: '#ffffff',
  },
}
```

### Register Custom Presets

```typescript
// payload.config.ts
import { coralReefPreset } from './theme/presets/coral-reef'

asaasPlugin({
  theme: {
    presets: {
      extra: [coralReefPreset],
      // Or replace all presets:
      // items: [coralReefPreset, otherPreset],
    },
  },
})
```

### Make Preset Available in Admin

The preset will now appear in **Admin → Globals → Theme → Color Preset**.

---

## Theme Palettes in Code

### Access Current Theme

```typescript
'use client'
import { useTheme } from '@bunyaan/asaas/providers'

function MyComponent() {
  const { 
    isDark,           // Current mode
    mode,             // 'light' | 'dark' | 'system'
    setMode,          // Change mode
    toggleTheme,      // Toggle light/dark
    palette,          // Current color palette
    resolvedTheme,    // Full resolved theme data
  } = useTheme()
  
  return (
    <div style={{ color: palette.primary }}>
      Current theme: {isDark ? 'Dark' : 'Light'}
    </div>
  )
}
```

### Server-Side Theme Access

```typescript
import { getThemeData } from '@bunyaan/asaas/theme'

async function ServerComponent() {
  const theme = await getThemeData()
  
  return (
    <div>
      Primary color: {theme.colors.light.primary}
    </div>
  )
}
```

### Theme Context Data

```typescript
interface ThemeContextType {
  // Current state
  isDark: boolean
  mode: 'light' | 'dark' | 'system'
  resolvedMode: 'light' | 'dark'
  
  // Actions
  setMode: (mode: 'light' | 'dark' | 'system') => void
  toggleTheme: () => void
  
  // Palette access
  palette: {
    primary: string
    secondary: string
    accent: string
    background: string
    foreground: string
    card: string
    muted: string
    border: string
    destructive: string
    // ... all tokens
  }
  
  // Full theme data
  resolvedTheme: ThemeData
}
```

---

## CSS Variables Reference

Asaas uses CSS custom properties (variables) for theming. Use these in your Tailwind classes or custom CSS.

### Color Tokens

| Variable | Tailwind | Description |
|----------|----------|-------------|
| `--background` | `bg-background` | Page background |
| `--foreground` | `text-foreground` | Main text color |
| `--primary` | `bg-primary`, `text-primary` | Brand/action color |
| `--primary-foreground` | `text-primary-foreground` | Text on primary |
| `--secondary` | `bg-secondary` | Secondary brand color |
| `--secondary-foreground` | `text-secondary-foreground` | Text on secondary |
| `--accent` | `bg-accent` | Accent/highlight color |
| `--accent-foreground` | `text-accent-foreground` | Text on accent |
| `--card` | `bg-card` | Card background |
| `--card-foreground` | `text-card-foreground` | Card text |
| `--muted` | `bg-muted` | Subtle background |
| `--muted-foreground` | `text-muted-foreground` | Subtle text |
| `--border` | `border-border` | Border color |
| `--input` | `bg-input` | Input background |
| `--ring` | `ring-ring` | Focus ring color |
| `--destructive` | `bg-destructive` | Error/danger color |
| `--destructive-foreground` | `text-destructive-foreground` | Text on destructive |

### Surface Tokens

| Variable | Tailwind | Description |
|----------|----------|-------------|
| `--surface` | `bg-surface` | Alternate section background |
| `--surface-foreground` | `text-surface-foreground` | Surface text |

### Typography Tokens

| Variable | Description |
|----------|-------------|
| `--font-family` | Current locale's font family |
| `--font-family-heading` | Heading font (if different) |
| `--font-size-base` | Base font size |
| `--line-height-base` | Base line height |

### Radius Tokens

| Variable | Tailwind | Description |
|----------|----------|-------------|
| `--radius` | `rounded-lg` | Base border radius |
| `--radius-sm` | `rounded-sm` | Small radius |
| `--radius-md` | `rounded-md` | Medium radius |
| `--radius-full` | `rounded-full` | Full/pill radius |

### Using CSS Variables

```css
/* In custom CSS */
.my-custom-element {
  background-color: hsl(var(--primary));
  color: hsl(var(--primary-foreground));
  border-radius: var(--radius);
}

/* With opacity */
.my-overlay {
  background-color: hsl(var(--background) / 0.8);
}
```

```tsx
// In Tailwind classes
<div className="bg-primary text-primary-foreground rounded-lg">
  Themed content
</div>

// With opacity (Tailwind)
<div className="bg-primary/10 text-primary">
  Light primary background
</div>
```

---

## Adding Custom Tokens

Extend the theme system with your own tokens.

### Define Custom CSS Variables

```css
/* src/app/globals.css */
:root {
  /* Custom tokens */
  --brand-gradient: linear-gradient(135deg, hsl(var(--primary)), hsl(var(--secondary)));
  --shadow-brand: 0 4px 14px 0 hsl(var(--primary) / 0.3);
  --header-height: 64px;
  --sidebar-width: 280px;
}

.dark {
  /* Dark mode overrides */
  --shadow-brand: 0 4px 14px 0 hsl(var(--primary) / 0.5);
}
```

### Use Custom Tokens

```tsx
// In components
<div 
  className="bg-gradient-to-br from-primary to-secondary"
  style={{ boxShadow: 'var(--shadow-brand)' }}
>
  Branded content
</div>

// In Tailwind config (tailwind.config.ts)
export default {
  theme: {
    extend: {
      boxShadow: {
        brand: 'var(--shadow-brand)',
      },
      height: {
        header: 'var(--header-height)',
      },
      width: {
        sidebar: 'var(--sidebar-width)',
      },
    },
  },
}

// Then use
<header className="h-header shadow-brand">
```

### Theme-Aware Custom Components

```tsx
'use client'
import { useTheme } from '@bunyaan/asaas/providers'
import { cn } from '@bunyaan/asaas/utils'

interface BrandCardProps {
  variant?: 'default' | 'gradient' | 'outline'
  children: React.ReactNode
  className?: string
}

export function BrandCard({ variant = 'default', children, className }: BrandCardProps) {
  const { isDark } = useTheme()
  
  return (
    <div
      className={cn(
        'rounded-lg p-6 transition-all',
        {
          'bg-card border border-border': variant === 'default',
          'bg-gradient-to-br from-primary to-secondary text-white': variant === 'gradient',
          'border-2 border-primary bg-transparent': variant === 'outline',
        },
        isDark && variant === 'gradient' && 'opacity-90',
        className
      )}
    >
      {children}
    </div>
  )
}
```

---

## Header & Footer Theming

Independently theme the header and footer.

### Admin Configuration

1. Go to **Admin → Globals → Theme**
2. Scroll to **Header** section:
   - Background Color (light mode)
   - Text Color (light mode)
   - Background Color (dark mode)
   - Text Color (dark mode)
3. Same for **Footer** section

### Code Access

```typescript
'use client'
import { useHeaderTheme } from '@bunyaan/asaas/providers'

function Header() {
  const { backgroundColor, textColor } = useHeaderTheme()
  
  return (
    <header style={{ backgroundColor, color: textColor }}>
      {/* Header content */}
    </header>
  )
}
```

---

## Best Practices

### 1. Always Use Semantic Tokens

```tsx
// ✅ Correct — adapts to theme
<div className="bg-background text-foreground border-border">

// ❌ Avoid — won't adapt
<div className="bg-white text-black border-gray-200">
```

### 2. Test Both Modes

Always verify components in light AND dark mode:

```tsx
// Add to your component during development
<button onClick={toggleTheme}>Toggle Theme</button>
```

### 3. Use Theme-Aware Shadows

```tsx
// ✅ Shadows that work in both modes
<div className="shadow-lg dark:shadow-2xl dark:shadow-black/20">

// Or use CSS variables
<div style={{ boxShadow: 'var(--shadow-brand)' }}>
```

### 4. Handle Images

```tsx
// Different images per mode
<img src={logo} className="dark:hidden" alt="Logo" />
<img src={logoDark} className="hidden dark:block" alt="Logo" />

// Or use CSS filter
<img className="dark:invert" src={logo} alt="Logo" />
```

### 5. Respect System Preference

```typescript
// Allow system preference
const { setMode } = useTheme()

<button onClick={() => setMode('system')}>
  Use System Preference
</button>
```

---

## Related

- [Themes Guide](./themes.md) — Basic theming
- [Locale Guide](./locale.md) — Multi-language setup
- [Blocks Guide](./blocks.md) — Themed block patterns

---

[← Back to Feature Guides](../README.md#-feature-guides)
