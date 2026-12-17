← [Back to Documentation](../README.md)

---

# UI Components

Reusable UI components from `@bunyaan/asaas/ui`.

## Buttons

### `AsaasButton`

Theme-aware button component.

```typescript
import { AsaasButton } from '@bunyaan/asaas/ui'
```

**Props:**
| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `variant` | `'primary' \| 'secondary' \| 'outline' \| 'ghost' \| 'destructive' \| 'link'` | `'primary'` | Button style |
| `size` | `'sm' \| 'md' \| 'lg'` | `'md'` | Button size |
| `href` | `string` | — | Link destination |
| `disabled` | `boolean` | `false` | Disabled state |
| `loading` | `boolean` | `false` | Show loading spinner |
| `icon` | `string` | — | Lucide icon name |
| `iconPosition` | `'left' \| 'right'` | `'left'` | Icon placement |

```tsx
<AsaasButton variant="primary">Click Me</AsaasButton>
<AsaasButton variant="outline" size="lg" href="/contact">Contact</AsaasButton>
<AsaasButton variant="destructive" icon="trash">Delete</AsaasButton>
<AsaasButton loading>Submitting...</AsaasButton>
```

---

## Form Components

### `AsaasInput`

Styled input field.

```tsx
import { AsaasInput } from '@bunyaan/asaas/ui'

<AsaasInput
  type="email"
  placeholder="Email address"
  value={email}
  onChange={(e) => setEmail(e.target.value)}
/>
```

### `AsaasSelect`

Dropdown select component.

```tsx
import { AsaasSelect } from '@bunyaan/asaas/ui'

<AsaasSelect
  options={[
    { value: 'us', label: 'United States' },
    { value: 'uk', label: 'United Kingdom' },
  ]}
  value={country}
  onChange={setCountry}
/>
```

### `AsaasField`

Form field wrapper with label and error.

```tsx
import { AsaasField, AsaasFieldLabel, AsaasFieldDescription, AsaasFieldError } from '@bunyaan/asaas/ui'

<AsaasField>
  <AsaasFieldLabel>Email</AsaasFieldLabel>
  <AsaasInput type="email" />
  <AsaasFieldDescription>We'll never share your email.</AsaasFieldDescription>
  <AsaasFieldError>{error}</AsaasFieldError>
</AsaasField>
```

---

## Navigation

### `LanguageSwitcher`

Language selection component.

```tsx
import { LanguageSwitcher } from '@bunyaan/asaas/ui'
```

**Props:**
| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `variant` | `'dropdown' \| 'segmented' \| 'toggle'` | `'dropdown'` | UI style |
| `showIcon` | `boolean` | `false` | Show globe icon |
| `languages` | `string[]` | All registered | Restrict shown locales |
| `reload` | `boolean` | `true` | Reload page on switch |

```tsx
<LanguageSwitcher />
<LanguageSwitcher variant="segmented" showIcon />
<LanguageSwitcher languages={['en', 'ar']} />
```

### `CurrencyMenu`

Currency selection component.

```tsx
import { CurrencyMenu } from '@bunyaan/asaas/ui'

<CurrencyMenu />
```

### `ThemeToggle`

Light/dark mode toggle.

```tsx
import { ThemeToggle } from '@bunyaan/asaas/ui'

<ThemeToggle />
```

---

## Media

### `MediaRenderer`

Display images and videos.

```tsx
import { MediaRenderer } from '@bunyaan/asaas/ui'
```

**Props:**
| Prop | Type | Description |
|------|------|-------------|
| `media` | `Media` | Media object from Payload |
| `className` | `string` | Container class |
| `imgClassName` | `string` | Image class |
| `editable` | `EditableProps` | Frontend editor config |

```tsx
<MediaRenderer
  media={product.image}
  className="w-full h-64"
  imgClassName="object-cover"
/>
```

### `AsaasIcon`

Lucide icon component.

```tsx
import { AsaasIcon } from '@bunyaan/asaas/ui'

<AsaasIcon name="home" className="w-6 h-6" />
<AsaasIcon name="shopping-cart" className="w-5 h-5 text-primary" />
```

### `CountryFlag`

Country flag display.

```tsx
import { CountryFlag } from '@bunyaan/asaas/ui'

<CountryFlag country="GB" />
<CountryFlag country="US" size={24} />
```

---

## Pricing

### `Price`

Display formatted price.

```tsx
import { Price } from '@bunyaan/asaas/ui'
```

**Props:**
| Prop | Type | Description |
|------|------|-------------|
| `amount` | `number` | Price in smallest units |
| `currency` | `string` | Override currency |
| `product` | `Product` | Product with pricing |
| `service` | `Service` | Service with pricing |

```tsx
<Price amount={2999} />           {/* £29.99 */}
<Price product={product} />       {/* Uses product pricing */}
<Price amount={5000} currency="USD" /> {/* $50.00 */}
```

---

## Pagination & Filtering

### `PaginationControls`

Page navigation.

```tsx
import { PaginationControls } from '@bunyaan/asaas/ui'

<PaginationControls
  currentPage={1}
  totalPages={10}
  onPageChange={setPage}
/>
```

### `SearchBar`

Site search input.

```tsx
import { SearchBar } from '@bunyaan/asaas/ui'

<SearchBar placeholder="Search..." />
<SearchBar onSearch={(query) => console.log(query)} />
```

### `CategoryFilter`

Filter by category.

```tsx
import { CategoryFilter } from '@bunyaan/asaas/ui'

<CategoryFilter
  categories={categories}
  selected={selectedCategory}
  onSelect={setSelectedCategory}
/>
```

---

## Modals & Dialogs

### `AsaasModal`

Modal dialog component.

```tsx
import { AsaasModal } from '@bunyaan/asaas/ui'

<AsaasModal
  open={isOpen}
  onClose={() => setIsOpen(false)}
  title="Confirm Action"
>
  <p>Are you sure you want to proceed?</p>
  <AsaasButton onClick={handleConfirm}>Confirm</AsaasButton>
</AsaasModal>
```

---

## Text & Content

### `MultilineText`

Preserves newlines from textarea fields.

```tsx
import { MultilineText } from '@bunyaan/asaas/ui'

<MultilineText text={description} />
```

### `HighlightText`

Highlight search matches.

```tsx
import { HighlightText } from '@bunyaan/asaas/search'

<HighlightText text="General Consultation" query="consult" />
```

---

## Frontend Editor

### `EditableText`

Inline text editing.

```tsx
import { EditableText } from '@bunyaan/asaas/frontend-editor'

<EditableText
  value={title}
  field="title"
  blockId={id}
  className="text-2xl font-bold"
/>
```

**Props:**
| Prop | Type | Description |
|------|------|-------------|
| `value` | `string` | Text content |
| `field` | `string` | Field path in block |
| `blockId` | `string` | Block ID |
| `multiline` | `boolean` | Textarea mode |
| `className` | `string` | CSS classes |

### `EditableImage`

Inline image editing.

```tsx
import { EditableImage } from '@bunyaan/asaas/frontend-editor'

<EditableImage
  image={media}
  field="image"
  blockId={id}
  className="w-full h-64"
/>
```

### `EditableBackground`

Editable background image.

```tsx
import { EditableBackground } from '@bunyaan/asaas/frontend-editor'

<EditableBackground
  image={backgroundImage}
  field="backgroundImage"
  blockId={id}
  className="py-24"
>
  <h1>Hero Content</h1>
</EditableBackground>
```

---

## Utilities

### `cn()`

Class name merger (tailwind-merge + clsx).

```tsx
import { cn } from '@bunyaan/asaas/utils'

<div className={cn(
  'base-class',
  isActive && 'active-class',
  variant === 'primary' ? 'bg-primary' : 'bg-secondary'
)} />
```

---

← [Back to Documentation](../README.md)
