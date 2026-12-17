[← Back to Feature Guides](../README.md#-feature-guides)

---

# Theme System

Customize colors, fonts, and dark mode for your Asaas application.

---

## Out-of-the-Box Theming

**Asaas provides a complete theme system with zero coding required.**

Everything is pre-built and configurable from the admin panel:

| Feature | Description | Configuration |
|---------|-------------|---------------|
| **Light & Dark Mode** | Full dark mode with automatic system detection | Built-in toggle |
| **Color Palettes** | Primary, secondary, accent, background, surface, text colors | Admin panel |
| **Theme Presets** | Pre-designed themes (Default, Ocean Breeze, Watermelon, etc.) | One-click apply |
| **Custom Fonts** | Google Fonts integration for headings and body | Admin panel |
| **RTL Typography** | Separate fonts for Arabic/Hebrew scripts | Admin panel |
| **Header/Footer Colors** | Independent header and footer theming | Admin panel |
| **Semantic Tokens** | CSS variables for consistent styling | Built-in |

**To customize**: Admin → Globals → Theme → Choose preset or customize colors, fonts, and dark mode.

**To extend**: Add custom CSS variables, create new theme presets in code, or override specific tokens.

**To disable dark mode**: Admin → Theme → Disable dark mode toggle, or set in code.

---

## Admin Configuration

The easiest way to customize themes is through the admin panel:

1. Go to `/admin` → **Globals** → **Theme**
2. Choose a preset (Default, Ocean Breeze, Watermelon, etc.) or customize:
   - **Light Mode Colors**: Primary, secondary, accent, background, surface, text
   - **Dark Mode Colors**: Same palette for dark mode
   - **Typography**: Fonts for English and Arabic
   - **Header/Footer**: Custom background and text colors

Changes apply instantly across the entire site.

## Using Theme in Code

### Access Theme Values

```tsx
'use client'
import { useTheme } from '@bunyaan/asaas/providers'

function MyComponent() {
  const { isDark, toggleTheme, palette } = useTheme()
  
  return (
    <button onClick={toggleTheme}>
      Current: {isDark ? 'Dark' : 'Light'}
    </button>
  )
}
```

### Theme Toggle Component

```tsx
import { ThemeToggle } from '@bunyaan/asaas/ui'

// In your header
<ThemeToggle />
```

## Semantic CSS Tokens

Always use semantic tokens instead of hardcoded colors. They automatically adapt to light/dark mode:

| Token | Tailwind Class | Usage |
|-------|----------------|-------|
| `--background` | `bg-background` | Page background |
| `--foreground` | `text-foreground` | Main text |
| `--primary` | `bg-primary`, `text-primary` | Brand color, CTAs |
| `--secondary` | `bg-secondary` | Supporting elements |
| `--accent` | `bg-accent` | Highlights |
| `--card` | `bg-card` | Card backgrounds |
| `--muted` | `bg-muted`, `text-muted-foreground` | Subtle elements |
| `--border` | `border-border` | Borders |
| `--destructive` | `bg-destructive` | Error states |

**Example:**

```tsx
// ✅ Correct — adapts to theme
<div className="bg-background text-foreground border border-border">
  <h1 className="text-primary">Title</h1>
  <p className="text-muted-foreground">Subtitle</p>
</div>

// ❌ Avoid — hardcoded colors
<div className="bg-white text-black border-gray-200">
```

## Dark Mode

Dark mode works automatically:

1. **User Toggle**: Click theme toggle button
2. **OS Preference**: Respects system dark mode setting
3. **Persistence**: Preference saved in localStorage

### Mode-Specific Styles

For rare cases where you need different styles per mode, use `dark:`:

```tsx
// Different shadows per mode
<div className="shadow-lg dark:shadow-none">

// Swap logos
<img src={logo} className="dark:hidden" />
<img src={darkLogo} className="hidden dark:block" />
```

## Custom Blocks with Themes

When building custom blocks, follow these patterns:

```tsx
'use client'
import { cn } from '@bunyaan/asaas/utils'

interface MyBlockProps {
  alternateBgColor?: boolean // Common block option
}

export function MyBlock({ alternateBgColor }: MyBlockProps) {
  return (
    <section className={cn(
      'py-16',
      alternateBgColor ? 'bg-surface' : 'bg-background'
    )}>
      <div className="container">
        <h2 className="text-foreground">Section Title</h2>
        <p className="text-muted-foreground">Description</p>
        
        <div className="bg-card border border-border rounded-2xl p-6">
          <span className="text-primary">Card content</span>
        </div>
      </div>
    </section>
  )
}
```

## Best Practices

1. **Use semantic tokens**: Let the theme system handle color switching
2. **Test both modes**: Always verify your UI in light and dark mode
3. **Avoid opacity on backgrounds**: Use semantic tokens like `bg-muted` instead of `bg-primary/10`
4. **Use `AsaasButton`**: It inherits theme button styles automatically

```tsx
import { AsaasButton } from '@bunyaan/asaas/ui'

<AsaasButton variant="primary">Styled automatically</AsaasButton>
```

## Related

- [Locale Guide](./locale.md) — Fonts can be set per locale
- [Blocks Guide](./blocks.md) — Creating themed blocks

---

[← Back to Feature Guides](../README.md#-feature-guides)
