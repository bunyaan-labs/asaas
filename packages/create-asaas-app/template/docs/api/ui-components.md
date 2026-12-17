← [Back to Documentation](../README.md)

---

# UI Components

Reusable UI components from `@bunyaan/asaas/ui`. All components are theme-aware and support RTL layouts.

---

## Buttons

### `AsaasButton`

Theme-aware button component with multiple variants, sizes, and icon support.

```typescript
import { AsaasButton } from '@bunyaan/asaas/ui'
```

#### Props

| Prop | Type | Default | Required | Description |
|------|------|---------|----------|-------------|
| `variant` | `'primary' \| 'secondary' \| 'outline' \| 'ghost' \| 'destructive' \| 'link'` | `'primary'` | No | Visual style variant |
| `size` | `'sm' \| 'md' \| 'lg' \| 'icon'` | `'md'` | No | Button size |
| `href` | `string` | — | No | If provided, renders as `<a>` link |
| `disabled` | `boolean` | `false` | No | Disables the button |
| `loading` | `boolean` | `false` | No | Shows loading spinner and disables |
| `icon` | `string` | — | No | Lucide icon name (e.g., `'arrow-right'`) |
| `iconPosition` | `'left' \| 'right'` | `'left'` | No | Icon placement relative to text |
| `className` | `string` | — | No | Additional CSS classes |
| `children` | `ReactNode` | — | No | Button content |
| `onClick` | `(e: MouseEvent) => void` | — | No | Click handler |
| `type` | `'button' \| 'submit' \| 'reset'` | `'button'` | No | Button type for forms |

#### Variants Explained

| Variant | Use Case | Appearance |
|---------|----------|------------|
| `primary` | Primary actions (Save, Submit, Buy) | Solid background with primary color |
| `secondary` | Secondary actions | Solid background with secondary color |
| `outline` | Alternative actions | Transparent with border |
| `ghost` | Subtle actions (menus, toolbars) | Transparent, shows background on hover |
| `destructive` | Dangerous actions (Delete, Remove) | Red/destructive color |
| `link` | Inline links styled as buttons | Looks like a link with underline |

#### Sizes

| Size | Height | Font Size | Use Case |
|------|--------|-----------|----------|
| `sm` | 32px | 14px | Compact UIs, tables |
| `md` | 40px | 14px | Default, most buttons |
| `lg` | 48px | 16px | Hero CTAs, prominent actions |
| `icon` | 40px × 40px | — | Icon-only buttons |

#### Examples

```tsx
// Basic usage
<AsaasButton>Click Me</AsaasButton>

// Variants
<AsaasButton variant="primary">Save Changes</AsaasButton>
<AsaasButton variant="outline">Cancel</AsaasButton>
<AsaasButton variant="destructive">Delete Account</AsaasButton>
<AsaasButton variant="ghost">More Options</AsaasButton>
<AsaasButton variant="link">Learn More</AsaasButton>

// Sizes
<AsaasButton size="sm">Small</AsaasButton>
<AsaasButton size="lg">Large CTA</AsaasButton>

// With icons
<AsaasButton icon="arrow-right" iconPosition="right">
  Continue
</AsaasButton>
<AsaasButton icon="trash" variant="destructive">
  Delete
</AsaasButton>
<AsaasButton size="icon" icon="menu" variant="ghost" />

// As link
<AsaasButton href="/contact" variant="outline">
  Contact Us
</AsaasButton>

// Loading state
<AsaasButton loading disabled>
  Submitting...
</AsaasButton>

// Form submit
<form onSubmit={handleSubmit}>
  <AsaasButton type="submit" loading={isSubmitting}>
    {isSubmitting ? 'Saving...' : 'Save'}
  </AsaasButton>
</form>
```

#### With buttonField

When using `buttonField` from Payload schema:

```tsx
import { resolveButtonFieldProps } from '@bunyaan/asaas/utils'

// In block config
buttonField({ name: 'ctaButton' })

// In component
<AsaasButton {...resolveButtonFieldProps(block.ctaButton)} />
```

---

## Form Components

### `AsaasInput`

Styled text input with theme support.

```typescript
import { AsaasInput } from '@bunyaan/asaas/ui'
```

#### Props

| Prop | Type | Default | Required | Description |
|------|------|---------|----------|-------------|
| `type` | `'text' \| 'email' \| 'password' \| 'tel' \| 'number' \| 'search' \| 'url'` | `'text'` | No | Input type |
| `placeholder` | `string` | — | No | Placeholder text |
| `value` | `string` | — | No | Controlled value |
| `defaultValue` | `string` | — | No | Uncontrolled default |
| `onChange` | `(e: ChangeEvent) => void` | — | No | Change handler |
| `disabled` | `boolean` | `false` | No | Disabled state |
| `error` | `boolean` | `false` | No | Error state styling |
| `className` | `string` | — | No | Additional CSS classes |
| `dir` | `'ltr' \| 'rtl'` | — | No | Text direction override |

#### Examples

```tsx
<AsaasInput
  type="email"
  placeholder="Enter your email"
  value={email}
  onChange={(e) => setEmail(e.target.value)}
/>

<AsaasInput
  type="password"
  placeholder="Password"
  error={!!errors.password}
/>

{/* Force LTR for email/phone even in RTL layout */}
<AsaasInput type="email" dir="ltr" />
```

---

### `AsaasSelect`

Dropdown select component.

```typescript
import { AsaasSelect } from '@bunyaan/asaas/ui'
```

#### Props

| Prop | Type | Default | Required | Description |
|------|------|---------|----------|-------------|
| `options` | `SelectOption[]` | — | Yes | Available options |
| `value` | `string` | — | No | Selected value |
| `onChange` | `(value: string) => void` | — | No | Change handler |
| `placeholder` | `string` | — | No | Placeholder when no selection |
| `disabled` | `boolean` | `false` | No | Disabled state |
| `error` | `boolean` | `false` | No | Error state |
| `className` | `string` | — | No | Additional CSS classes |

#### SelectOption Type

```typescript
interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}
```

#### Example

```tsx
<AsaasSelect
  options={[
    { value: 'us', label: 'United States' },
    { value: 'uk', label: 'United Kingdom' },
    { value: 'de', label: 'Germany' },
  ]}
  value={country}
  onChange={setCountry}
  placeholder="Select a country"
/>
```

---

### `AsaasTextarea`

Multi-line text input.

```typescript
import { AsaasTextarea } from '@bunyaan/asaas/ui'
```

#### Props

| Prop | Type | Default | Required | Description |
|------|------|---------|----------|-------------|
| `value` | `string` | — | No | Controlled value |
| `onChange` | `(e: ChangeEvent) => void` | — | No | Change handler |
| `placeholder` | `string` | — | No | Placeholder text |
| `rows` | `number` | `3` | No | Visible rows |
| `disabled` | `boolean` | `false` | No | Disabled state |
| `error` | `boolean` | `false` | No | Error state |
| `maxLength` | `number` | — | No | Character limit |

---

### Form Field Wrapper

Compose form fields with labels, descriptions, and error messages.

```typescript
import { 
  AsaasField, 
  AsaasFieldLabel, 
  AsaasFieldDescription, 
  AsaasFieldError 
} from '@bunyaan/asaas/ui'
```

#### Example

```tsx
<AsaasField>
  <AsaasFieldLabel required>Email Address</AsaasFieldLabel>
  <AsaasInput 
    type="email" 
    value={email}
    onChange={(e) => setEmail(e.target.value)}
    error={!!errors.email}
  />
  <AsaasFieldDescription>
    We'll never share your email with anyone.
  </AsaasFieldDescription>
  {errors.email && (
    <AsaasFieldError>{errors.email}</AsaasFieldError>
  )}
</AsaasField>
```

---

## Navigation Components

### `LanguageSwitcher`

Language selection dropdown or segmented control.

```typescript
import { LanguageSwitcher } from '@bunyaan/asaas/ui'
```

#### Props

| Prop | Type | Default | Required | Description |
|------|------|---------|----------|-------------|
| `variant` | `'dropdown' \| 'segmented' \| 'toggle'` | `'dropdown'` | No | UI style |
| `showIcon` | `boolean` | `false` | No | Show globe icon |
| `showLabel` | `boolean` | `true` | No | Show language names |
| `showFlag` | `boolean` | `false` | No | Show country flags |
| `languages` | `string[]` | All enabled | No | Restrict shown languages |
| `reload` | `boolean` | `true` | No | Reload page on switch |
| `className` | `string` | — | No | Additional CSS classes |

#### Variants

| Variant | Description | Best For |
|---------|-------------|----------|
| `dropdown` | Standard dropdown menu | Headers, most cases |
| `segmented` | Horizontal button group | 2-3 languages, prominent display |
| `toggle` | Simple toggle button | 2 languages only |

#### Example

```tsx
// Header dropdown
<LanguageSwitcher variant="dropdown" showIcon />

// Segmented in hero
<LanguageSwitcher variant="segmented" languages={['en', 'ar']} />

// With flags
<LanguageSwitcher showFlag showLabel={false} />
```

---

### `CurrencyMenu`

Currency selection dropdown.

```typescript
import { CurrencyMenu } from '@bunyaan/asaas/ui'
```

#### Props

| Prop | Type | Default | Required | Description |
|------|------|---------|----------|-------------|
| `showFlag` | `boolean` | `true` | No | Show currency flags |
| `showCode` | `boolean` | `true` | No | Show currency codes |
| `showSymbol` | `boolean` | `false` | No | Show currency symbols |
| `currencies` | `string[]` | All enabled | No | Restrict shown currencies |
| `className` | `string` | — | No | Additional CSS classes |

#### Example

```tsx
<CurrencyMenu />

// Custom display
<CurrencyMenu showSymbol showCode={false} />
```

---

### `ThemeToggle`

Light/dark mode toggle button.

```typescript
import { ThemeToggle } from '@bunyaan/asaas/ui'
```

#### Props

| Prop | Type | Default | Required | Description |
|------|------|---------|----------|-------------|
| `variant` | `'icon' \| 'switch' \| 'dropdown'` | `'icon'` | No | Toggle style |
| `showLabel` | `boolean` | `false` | No | Show "Light"/"Dark" label |
| `className` | `string` | — | No | Additional CSS classes |

#### Example

```tsx
// Icon button (sun/moon)
<ThemeToggle />

// With label
<ThemeToggle showLabel />

// Switch toggle
<ThemeToggle variant="switch" />
```

---

## Media Components

### `MediaRenderer`

Display images and videos from Payload Media collections with optimizations.

```typescript
import { MediaRenderer } from '@bunyaan/asaas/ui'
```

#### Props

| Prop | Type | Default | Required | Description |
|------|------|---------|----------|-------------|
| `media` | `Media \| null` | — | Yes | Media object from Payload |
| `className` | `string` | — | No | Container CSS classes |
| `imgClassName` | `string` | — | No | Image-specific CSS classes |
| `sizes` | `string` | — | No | Responsive sizes attribute |
| `priority` | `boolean` | `false` | No | Load as priority (above-fold) |
| `fill` | `boolean` | `false` | No | Fill parent container |
| `width` | `number` | — | No | Fixed width |
| `height` | `number` | — | No | Fixed height |
| `quality` | `number` | `75` | No | Image quality (1-100) |

#### Media Type

```typescript
interface Media {
  id: string
  url: string
  alt?: string
  width?: number
  height?: number
  mimeType?: string
  filename?: string
  sizes?: {
    thumbnail?: { url: string; width: number; height: number }
    card?: { url: string; width: number; height: number }
    // ... other sizes
  }
}
```

#### Examples

```tsx
// Basic usage
<MediaRenderer media={product.image} />

// With responsive sizes
<MediaRenderer
  media={product.image}
  className="w-full h-64"
  imgClassName="object-cover"
  sizes="(max-width: 768px) 100vw, 50vw"
/>

// Priority loading for hero
<MediaRenderer
  media={hero.backgroundImage}
  priority
  fill
  className="absolute inset-0"
  imgClassName="object-cover"
/>

// Fixed dimensions
<MediaRenderer
  media={user.avatar}
  width={48}
  height={48}
  className="rounded-full"
/>
```

#### When to Use

Use `MediaRenderer` instead of `<img>` when:
- Displaying images from Payload collections
- Need automatic optimization and responsive images
- Want consistent loading behavior
- Need to handle missing/null images gracefully

---

### `AsaasIcon`

Lucide icon component with consistent sizing and styling.

```typescript
import { AsaasIcon } from '@bunyaan/asaas/ui'
```

#### Props

| Prop | Type | Default | Required | Description |
|------|------|---------|----------|-------------|
| `name` | `string` | — | Yes | Lucide icon name (e.g., `'home'`, `'shopping-cart'`) |
| `size` | `number` | `24` | No | Icon size in pixels |
| `className` | `string` | — | No | CSS classes for styling |
| `strokeWidth` | `number` | `2` | No | Stroke width |

#### Common Icon Names

| Category | Icons |
|----------|-------|
| Navigation | `home`, `menu`, `x`, `arrow-left`, `arrow-right`, `chevron-down` |
| Actions | `plus`, `minus`, `edit`, `trash`, `save`, `download`, `upload` |
| Status | `check`, `check-circle`, `alert-circle`, `info`, `loader` |
| Commerce | `shopping-cart`, `credit-card`, `package`, `truck` |
| Social | `heart`, `share-2`, `star`, `message-circle` |
| User | `user`, `users`, `settings`, `log-out` |
| Media | `image`, `play`, `pause`, `volume-2` |

#### Examples

```tsx
// Basic usage
<AsaasIcon name="home" />

// With size and color
<AsaasIcon name="shopping-cart" size={20} className="text-primary" />

// In a button
<button className="flex items-center gap-2">
  <AsaasIcon name="plus" size={16} />
  Add Item
</button>

// Loading spinner
<AsaasIcon name="loader" className="animate-spin" />

// Error state
<AsaasIcon name="alert-circle" className="text-destructive" />
```

---

### `CountryFlag`

Display country flags.

```typescript
import { CountryFlag } from '@bunyaan/asaas/ui'
```

#### Props

| Prop | Type | Default | Required | Description |
|------|------|---------|----------|-------------|
| `country` | `string` | — | Yes | ISO 3166-1 alpha-2 code (e.g., `'US'`, `'GB'`) |
| `size` | `number` | `20` | No | Flag width in pixels |
| `className` | `string` | — | No | Additional CSS classes |

#### Example

```tsx
<CountryFlag country="GB" />
<CountryFlag country="US" size={24} />
<CountryFlag country="SA" className="rounded" />
```

---

## Pricing Components

### `Price`

Display formatted price with currency symbol.

```typescript
import { Price } from '@bunyaan/asaas/ui'
```

#### Props

| Prop | Type | Default | Required | Description |
|------|------|---------|----------|-------------|
| `amount` | `number` | — | Conditional | Price in smallest units |
| `currency` | `string` | Current | No | Currency code override |
| `product` | `Product` | — | Conditional | Product with pricing |
| `service` | `Service` | — | Conditional | Service with pricing |
| `showCurrency` | `boolean` | `true` | No | Show currency code/symbol |
| `className` | `string` | — | No | CSS classes |

**Note:** Provide either `amount`, `product`, or `service`.

#### Examples

```tsx
// From amount (in smallest units - cents/pence)
<Price amount={2999} />           // "£29.99"
<Price amount={5000} currency="USD" /> // "$50.00"

// From product (uses current currency)
<Price product={product} />

// From service
<Price service={service} />

// Styling
<Price amount={2999} className="text-2xl font-bold text-primary" />
```

---

### `PriceRange`

Display price range for variable-priced items.

```typescript
import { PriceRange } from '@bunyaan/asaas/ui'
```

#### Props

| Prop | Type | Default | Required | Description |
|------|------|---------|----------|-------------|
| `min` | `number` | — | Yes | Minimum price (smallest units) |
| `max` | `number` | — | Yes | Maximum price (smallest units) |
| `currency` | `string` | Current | No | Currency code |
| `className` | `string` | — | No | CSS classes |

#### Example

```tsx
<PriceRange min={1999} max={4999} />
// "£19.99 - £49.99"
```

---

### `CompareAtPrice`

Display original price with strikethrough for sales.

```typescript
import { CompareAtPrice } from '@bunyaan/asaas/ui'
```

#### Props

| Prop | Type | Default | Required | Description |
|------|------|---------|----------|-------------|
| `price` | `number` | — | Yes | Current price |
| `compareAt` | `number` | — | Yes | Original price |
| `currency` | `string` | Current | No | Currency code |
| `className` | `string` | — | No | CSS classes |

#### Example

```tsx
<CompareAtPrice price={1999} compareAt={2999} />
// "£19.99 £29.99" (with £29.99 struck through)
```

---

## Pagination & Search

### `PaginationControls`

Page navigation component.

```typescript
import { PaginationControls } from '@bunyaan/asaas/ui'
```

#### Props

| Prop | Type | Default | Required | Description |
|------|------|---------|----------|-------------|
| `currentPage` | `number` | — | Yes | Current page (1-indexed) |
| `totalPages` | `number` | — | Yes | Total number of pages |
| `onPageChange` | `(page: number) => void` | — | Yes | Page change handler |
| `showFirstLast` | `boolean` | `true` | No | Show first/last buttons |
| `siblingCount` | `number` | `1` | No | Pages shown beside current |
| `className` | `string` | — | No | CSS classes |

#### Example

```tsx
<PaginationControls
  currentPage={page}
  totalPages={totalPages}
  onPageChange={setPage}
/>
```

---

### `SearchBar`

Site search input with optional instant search.

```typescript
import { SearchBar } from '@bunyaan/asaas/ui'
```

#### Props

| Prop | Type | Default | Required | Description |
|------|------|---------|----------|-------------|
| `placeholder` | `string` | `'Search...'` | No | Placeholder text |
| `onSearch` | `(query: string) => void` | — | No | Search handler |
| `instant` | `boolean` | `false` | No | Search as you type |
| `debounce` | `number` | `300` | No | Debounce delay (ms) |
| `className` | `string` | — | No | CSS classes |

#### Example

```tsx
// Form-based search
<SearchBar 
  placeholder="Search products..." 
  onSearch={(query) => router.push(`/search?q=${query}`)}
/>

// Instant search
<SearchBar
  instant
  debounce={200}
  onSearch={handleSearch}
/>
```

---

## Modal & Dialog

### `AsaasModal`

Modal dialog component.

```typescript
import { AsaasModal } from '@bunyaan/asaas/ui'
```

#### Props

| Prop | Type | Default | Required | Description |
|------|------|---------|----------|-------------|
| `open` | `boolean` | — | Yes | Open state |
| `onClose` | `() => void` | — | Yes | Close handler |
| `title` | `string` | — | No | Modal title |
| `description` | `string` | — | No | Modal description |
| `children` | `ReactNode` | — | Yes | Modal content |
| `size` | `'sm' \| 'md' \| 'lg' \| 'xl' \| 'full'` | `'md'` | No | Modal width |
| `closeOnOverlay` | `boolean` | `true` | No | Close when clicking overlay |
| `closeOnEscape` | `boolean` | `true` | No | Close on Escape key |
| `showClose` | `boolean` | `true` | No | Show close button |

#### Example

```tsx
function ConfirmDialog({ isOpen, onClose, onConfirm }) {
  return (
    <AsaasModal
      open={isOpen}
      onClose={onClose}
      title="Confirm Delete"
      description="This action cannot be undone."
    >
      <p>Are you sure you want to delete this item?</p>
      
      <div className="flex justify-end gap-2 mt-4">
        <AsaasButton variant="outline" onClick={onClose}>
          Cancel
        </AsaasButton>
        <AsaasButton variant="destructive" onClick={onConfirm}>
          Delete
        </AsaasButton>
      </div>
    </AsaasModal>
  )
}
```

---

## Frontend Editor Components

### `EditableText`

Inline text editing for frontend editor.

```typescript
import { EditableText } from '@bunyaan/asaas/frontend-editor'
```

#### Props

| Prop | Type | Default | Required | Description |
|------|------|---------|----------|-------------|
| `value` | `string` | — | Yes | Text content to display/edit |
| `field` | `string` | — | Yes | Field path in block schema |
| `blockId` | `string` | — | Yes | Block ID for saving |
| `multiline` | `boolean` | `false` | No | Allow multiple lines (textarea) |
| `className` | `string` | — | No | CSS classes |
| `placeholder` | `string` | — | No | Placeholder when empty |

#### How It Works

- In **view mode**: Renders as plain text (`<span>` or `<div>`)
- In **edit mode**: Renders as editable input/textarea
- Changes save automatically when editor exits

#### Example

```tsx
function HeroBlock({ id, heading, subheading }) {
  return (
    <div>
      <h1 className="text-4xl font-bold">
        <EditableText 
          value={heading} 
          field="heading" 
          blockId={id}
          className="inline"
        />
      </h1>
      
      <p className="text-lg text-muted-foreground">
        <EditableText 
          value={subheading} 
          field="subheading" 
          blockId={id}
          multiline
        />
      </p>
    </div>
  )
}
```

---

### `EditableImage`

Inline image editing for frontend editor.

```typescript
import { EditableImage } from '@bunyaan/asaas/frontend-editor'
```

#### Props

| Prop | Type | Default | Required | Description |
|------|------|---------|----------|-------------|
| `image` | `Media \| null` | — | Yes | Current image |
| `field` | `string` | — | Yes | Field path in block schema |
| `blockId` | `string` | — | Yes | Block ID |
| `className` | `string` | — | No | Container CSS classes |
| `children` | `ReactNode` | — | No | Render prop for custom display |

#### How It Works

- In **view mode**: Renders children or default image
- In **edit mode**: Shows upload overlay on hover/focus
- Clicking opens media library for selection

#### Example

```tsx
function DoctorCard({ id, photo, name }) {
  return (
    <div className="rounded-lg overflow-hidden">
      <EditableImage
        image={photo}
        field="photo"
        blockId={id}
        className="aspect-square"
      >
        <MediaRenderer
          media={photo}
          className="w-full h-full object-cover"
        />
      </EditableImage>
      
      <h3>{name}</h3>
    </div>
  )
}
```

---

### `EditableBackground`

Editable background image wrapper.

```typescript
import { EditableBackground } from '@bunyaan/asaas/frontend-editor'
```

#### Props

| Prop | Type | Default | Required | Description |
|------|------|---------|----------|-------------|
| `image` | `Media \| null` | — | Yes | Background image |
| `field` | `string` | — | Yes | Field path |
| `blockId` | `string` | — | Yes | Block ID |
| `className` | `string` | — | No | Container CSS classes |
| `overlay` | `boolean \| string` | `false` | No | Dark overlay (`true` for default, or CSS class) |
| `children` | `ReactNode` | — | Yes | Section content |

#### Example

```tsx
function HeroSection({ id, backgroundImage, heading }) {
  return (
    <EditableBackground
      image={backgroundImage}
      field="backgroundImage"
      blockId={id}
      className="py-24 min-h-[500px]"
      overlay="bg-black/50"
    >
      <div className="container text-white text-center">
        <h1 className="text-5xl font-bold">
          <EditableText value={heading} field="heading" blockId={id} />
        </h1>
      </div>
    </EditableBackground>
  )
}
```

---

## Utility Components

### `MultilineText`

Preserves newlines from textarea fields (renders `\n` as `<br>`).

```typescript
import { MultilineText } from '@bunyaan/asaas/ui'
```

#### Props

| Prop | Type | Default | Required | Description |
|------|------|---------|----------|-------------|
| `text` | `string` | — | Yes | Text with newlines |
| `className` | `string` | — | No | CSS classes |

#### Example

```tsx
// Input: "Line 1\nLine 2\nLine 3"
<MultilineText text={description} className="text-muted-foreground" />
// Output: 
// Line 1
// Line 2
// Line 3
```

---

### `HighlightText`

Highlight search matches in text.

```typescript
import { HighlightText } from '@bunyaan/asaas/search'
```

#### Props

| Prop | Type | Default | Required | Description |
|------|------|---------|----------|-------------|
| `text` | `string` | — | Yes | Full text |
| `query` | `string` | — | Yes | Search query to highlight |
| `className` | `string` | — | No | Container CSS classes |
| `highlightClassName` | `string` | `'bg-yellow-200'` | No | Highlight CSS classes |

#### Example

```tsx
<HighlightText 
  text="General Consultation" 
  query="consult"
  highlightClassName="bg-primary/20 font-medium"
/>
// Output: "General <mark>Consult</mark>ation"
```

---

## Utility Functions

### `cn()`

Class name utility (combines `clsx` and `tailwind-merge`).

```typescript
import { cn } from '@bunyaan/asaas/utils'
```

#### Usage

```typescript
cn(
  'base-class',                           // Always applied
  isActive && 'active-class',             // Conditional
  variant === 'primary' ? 'bg-primary' : 'bg-secondary', // Ternary
  className                               // Passthrough from props
)
```

#### Example

```tsx
function Card({ className, highlighted, children }) {
  return (
    <div className={cn(
      'rounded-lg border p-4',
      highlighted && 'border-primary bg-primary/5',
      className
    )}>
      {children}
    </div>
  )
}
```

---

### `resolveButtonFieldProps()`

Convert `buttonField` data to `AsaasButton` props.

```typescript
import { resolveButtonFieldProps } from '@bunyaan/asaas/utils'
```

#### Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `button` | `ButtonFieldData` | Yes | Button field data from Payload |

#### Returns

`AsaasButtonProps` - Props object for `AsaasButton`

#### Example

```tsx
// In block config
buttonField({ name: 'ctaButton' })

// In component
function MyBlock({ ctaButton }) {
  if (!ctaButton?.label) return null
  
  return (
    <AsaasButton {...resolveButtonFieldProps(ctaButton)}>
      {ctaButton.label}
    </AsaasButton>
  )
}
```

---

← [Back to Documentation](../README.md)
