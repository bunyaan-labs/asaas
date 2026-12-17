← [Back to Documentation](../README.md)

---

# Providers

React context providers from Asaas. These providers manage global state and must wrap your application (automatically included via `AsaasLayout` or `Providers`).

---

## Root Provider

### `Providers`

The root provider that wraps your application. Automatically included when using `AsaasLayout`.

```typescript
import { Providers } from '@bunyaan/asaas/providers'
```

#### Props

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `initialLocale` | `string` | Yes | Initial locale code (e.g., `'en'`) |
| `initialTheme` | `'light' \| 'dark'` | No | Initial theme mode |
| `initialCurrency` | `string` | Yes | Initial currency code (e.g., `'GBP'`) |
| `settings` | `AppSettings` | Yes | Website settings object |
| `authSettings` | `AuthSettings` | Yes | Auth configuration |
| `paymentSettings` | `PaymentSettings` | No | Payment configuration |
| `pageUrls` | `PageUrls` | Yes | Page URL mappings |
| `themeData` | `ThemeConfig` | No | Theme configuration |
| `translations` | `object` | No | Custom translations |
| `children` | `ReactNode` | Yes | App content |

#### Provider Hierarchy

```
Providers
├── AppSettingsProvider      — Website settings
├── AuthSettingsProvider     — Auth configuration
├── PaymentSettingsProvider  — Payment configuration
├── CurrencyProvider         — Currency state
├── LocaleProvider           — Locale & translations
├── ThemeProvider            — Theme state
├── HeaderThemeProvider      — Header-specific theme
├── CartProvider             — Shopping cart
├── CheckoutProvider         — Checkout flow
├── CookieConsentProvider    — Cookie consent banner
├── NotificationProvider     — Realtime notifications
└── FrontendEditProvider     — Frontend editing
```

#### Example (Manual Setup)

Usually you don't need this — `AsaasLayout` handles it. For custom setups:

```tsx
// src/app/(frontend)/layout.tsx
import { Providers } from '@bunyaan/asaas/providers'
import { getLayoutData } from '@bunyaan/asaas/server'

export default async function Layout({ children }) {
  const data = await getLayoutData()
  
  return (
    <html>
      <body>
        <Providers
          initialLocale={data.locale}
          initialCurrency={data.currency}
          settings={data.settings}
          authSettings={data.authSettings}
          pageUrls={data.pageUrls}
          themeData={data.theme}
        >
          {children}
        </Providers>
      </body>
    </html>
  )
}
```

---

## Locale Provider

### `LocaleProvider`

Provides locale context including current locale, text direction, and translation functions.

```typescript
import { LocaleProvider } from '@bunyaan/asaas/providers'
```

#### Props

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `initialLocale` | `string` | Yes | Initial locale code |
| `translations` | `object` | No | Translation messages |
| `children` | `ReactNode` | Yes | Child components |

#### Context Values (via `useLocale()`)

| Value | Type | Description |
|-------|------|-------------|
| `locale` | `string` | Current locale code (e.g., `'en'`, `'ar'`) |
| `dir` | `'ltr' \| 'rtl'` | Text direction based on locale |
| `t` | `(key: string, fallback?: string) => string` | Translation function |
| `setLocale` | `(locale: string) => void` | Switch to different locale |
| `formatDate` | `(date: Date \| string, options?: Intl.DateTimeFormatOptions) => string` | Locale-aware date formatting |
| `formatCurrency` | `(amount: number, currency?: string) => string` | Locale-aware currency formatting |
| `formatNumber` | `(value: number, options?: Intl.NumberFormatOptions) => string` | Locale-aware number formatting |

#### Translation Function Details

```typescript
// Get translation by dot-notation key
t('common.search')           // Returns translation or 'common.search'
t('common.search', 'Search') // Returns translation or 'Search'

// Nested keys
t('booking.steps.selectService', 'Select Service')
```

#### RTL Detection

The provider automatically sets `dir` based on locale:
- **RTL locales:** `ar`, `fa`, `he`, `ur`, `arc`, `dv`, `ps`, `ku`, `ug`, `syr`, `yi`
- **LTR locales:** All others

#### Example

```tsx
function BookingHeader() {
  const { locale, dir, t, formatDate } = useLocale()
  
  return (
    <div dir={dir} className={dir === 'rtl' ? 'text-right' : 'text-left'}>
      <h1>{t('booking.title', 'Book an Appointment')}</h1>
      <p>{t('booking.subtitle', 'Select your preferred date and time')}</p>
      <p>Today: {formatDate(new Date(), { dateStyle: 'full' })}</p>
    </div>
  )
}
```

---

## Theme Provider

### `ThemeProvider`

Provides theme context including current mode, color palette, and theme switching.

```typescript
import { ThemeProvider } from '@bunyaan/asaas/providers'
```

#### Props

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `initialMode` | `'light' \| 'dark'` | No | Initial theme mode |
| `themeData` | `ThemeConfig` | No | Theme configuration |
| `children` | `ReactNode` | Yes | Child components |

#### Context Values (via `useTheme()`)

| Value | Type | Description |
|-------|------|-------------|
| `themeMode` | `'light' \| 'dark' \| undefined` | Current theme mode (`undefined` during SSR) |
| `isDark` | `boolean` | `true` if dark mode is active |
| `palette` | `ThemePalette` | Active color palette |
| `toggleTheme` | `() => void` | Switch between light/dark |
| `setThemeMode` | `(mode: 'light' \| 'dark') => void` | Set specific mode |

#### ThemePalette Structure

```typescript
interface ThemePalette {
  // Brand colors
  primary: string              // Primary brand color
  primaryForeground: string    // Text on primary
  secondary: string            // Secondary brand color
  secondaryForeground: string
  accent: string               // Accent for highlights
  accentForeground: string
  
  // Surfaces
  background: string           // Page background
  foreground: string           // Primary text
  card: string                 // Card/container background
  cardForeground: string
  muted: string                // Muted/subtle background
  mutedForeground: string      // Secondary text
  surface: string              // Alternate section background
  
  // UI elements
  border: string               // Border color
  input: string                // Input field background
  ring: string                 // Focus ring color
  
  // Semantic colors
  destructive: string          // Error/delete
  destructiveForeground: string
  success: string              // Success states
  successForeground: string
  warning: string              // Warning states
  warningForeground: string
}
```

#### Example

```tsx
function ThemedSection({ children }) {
  const { isDark, palette, toggleTheme } = useTheme()
  
  return (
    <section style={{
      backgroundColor: palette.card,
      color: palette.cardForeground,
      borderColor: palette.border,
    }}>
      {children}
      
      <button 
        onClick={toggleTheme}
        style={{ color: palette.primary }}
      >
        {isDark ? '☀️ Light' : '🌙 Dark'}
      </button>
    </section>
  )
}
```

#### Using with Tailwind

Semantic tokens are available as CSS variables and Tailwind classes:

```tsx
<div className="bg-card text-card-foreground border-border">
  <h1 className="text-foreground">Title</h1>
  <p className="text-muted-foreground">Description</p>
  <button className="bg-primary text-primary-foreground">Action</button>
</div>
```

---

## Currency Provider

### `CurrencyProvider`

Provides currency context for multi-currency pricing.

```typescript
import { CurrencyProvider } from '@bunyaan/asaas/providers'
```

#### Props

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `initialCurrency` | `string` | Yes | Initial currency code |
| `children` | `ReactNode` | Yes | Child components |

#### Context Values (via `useCurrency()`)

| Value | Type | Description |
|-------|------|-------------|
| `currency` | `string` | Current currency code (e.g., `'USD'`, `'GBP'`) |
| `setCurrency` | `(currency: string) => void` | Switch currency |
| `supportedCurrencies` | `string[]` | Enabled currency codes |
| `formatPrice` | `(amount: number, currency?: string) => string` | Format price |

#### Price Formatting

Prices in Asaas are stored in **smallest units** (cents, pence, etc.):

```typescript
const { formatPrice, currency } = useCurrency()

// Current currency is GBP
formatPrice(2999)          // "£29.99"
formatPrice(2999, 'USD')   // "$29.99"
formatPrice(3000, 'JPY')   // "¥3,000" (zero-decimal)
```

#### Example

```tsx
function PricingCard({ product }) {
  const { currency, setCurrency, supportedCurrencies, formatPrice } = useCurrency()
  
  return (
    <div>
      <h2>{product.title}</h2>
      <p className="text-2xl font-bold">
        {formatPrice(product.price)}
      </p>
      
      <select 
        value={currency} 
        onChange={(e) => setCurrency(e.target.value)}
      >
        {supportedCurrencies.map(code => (
          <option key={code} value={code}>{code}</option>
        ))}
      </select>
    </div>
  )
}
```

---

## Cart Provider

### `CartProvider`

Provides shopping cart state and operations.

```typescript
import { CartProvider } from '@bunyaan/asaas/providers'
```

#### Props

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `children` | `ReactNode` | Yes | Child components |

#### Context Values (via `useCart()`)

| Value | Type | Description |
|-------|------|-------------|
| `items` | `CartItem[]` | Items in cart |
| `itemCount` | `number` | Total quantity (sum of all quantities) |
| `total` | `number` | Cart total in smallest units |
| `isEmpty` | `boolean` | `true` if cart is empty |
| `addItem` | `(item: AddCartItemInput) => void` | Add item to cart |
| `removeItem` | `(itemId: string) => void` | Remove item by ID |
| `updateQuantity` | `(itemId: string, quantity: number) => void` | Update item quantity |
| `clearCart` | `() => void` | Remove all items |
| `isOpen` | `boolean` | Cart drawer open state |
| `openCart` | `() => void` | Open cart drawer |
| `closeCart` | `() => void` | Close cart drawer |

#### CartItem Type

```typescript
interface CartItem {
  id: string              // Unique ID (productId + variantId)
  productId: string       // Product ID
  variantId?: string      // Variant ID
  title: string           // Display title
  variantTitle?: string   // Variant description
  price: number           // Unit price (smallest units)
  quantity: number        // Quantity
  image?: {
    url: string
    alt?: string
  }
  metadata?: Record<string, any>
}
```

#### AddCartItemInput Type

```typescript
interface AddCartItemInput {
  id: string              // Unique ID
  productId: string       // Product ID
  variantId?: string      // Variant ID
  title: string           // Display title
  variantTitle?: string   // Variant description
  price: number           // Unit price (smallest units)
  quantity: number        // Quantity to add
  image?: { url: string; alt?: string }
  metadata?: Record<string, any>
}
```

#### Example

```tsx
function AddToCartButton({ product, variant }) {
  const { addItem, openCart, items } = useCart()
  
  const itemId = variant ? `${product.id}-${variant.id}` : product.id
  const inCart = items.find(i => i.id === itemId)
  
  const handleAdd = () => {
    addItem({
      id: itemId,
      productId: product.id,
      variantId: variant?.id,
      title: product.title,
      variantTitle: variant?.title,
      price: variant?.price ?? product.price,
      quantity: 1,
      image: product.image,
    })
    openCart()
  }
  
  return (
    <button onClick={handleAdd}>
      {inCart ? `In Cart (${inCart.quantity})` : 'Add to Cart'}
    </button>
  )
}
```

---

## Checkout Provider

### `CheckoutProvider`

Provides checkout flow state and operations.

```typescript
import { CheckoutProvider } from '@bunyaan/asaas/providers'
```

#### Context Values (via `useCheckout()`)

| Value | Type | Description |
|-------|------|-------------|
| `step` | `number` | Current step (1-indexed) |
| `setStep` | `(step: number) => void` | Navigate to step |
| `customerInfo` | `CustomerInfo \| null` | Customer information |
| `setCustomerInfo` | `(info: CustomerInfo) => void` | Set customer info |
| `shippingAddress` | `Address \| null` | Shipping address |
| `setShippingAddress` | `(address: Address) => void` | Set shipping |
| `billingAddress` | `Address \| null` | Billing address |
| `setBillingAddress` | `(address: Address) => void` | Set billing |
| `shippingMethod` | `string \| null` | Selected shipping |
| `setShippingMethod` | `(method: string) => void` | Select shipping |
| `paymentMethod` | `string \| null` | Selected payment |
| `setPaymentMethod` | `(method: string) => void` | Select payment |
| `processPayment` | `() => Promise<PaymentResult>` | Process payment |
| `isProcessing` | `boolean` | Processing state |
| `error` | `string \| null` | Error message |

#### CustomerInfo Type

```typescript
interface CustomerInfo {
  firstName: string
  lastName: string
  email: string
  phone?: string
  metadata?: Record<string, any>
}
```

#### Address Type

```typescript
interface Address {
  line1: string
  line2?: string
  city: string
  state?: string
  postalCode: string
  country: string        // ISO 3166-1 alpha-2
}
```

#### PaymentResult Type

```typescript
interface PaymentResult {
  success: boolean
  orderId?: string       // For e-commerce
  bookingId?: string     // For bookings
  error?: string
  redirectUrl?: string   // 3DS redirect
}
```

---

## Settings Providers

### `AppSettingsProvider`

Provides website settings.

```typescript
import { AppSettingsProvider } from '@bunyaan/asaas/providers'
```

#### Context Values (via `useAppSettings()`)

| Value | Type | Description |
|-------|------|-------------|
| `siteName` | `string` | Website name |
| `logo` | `Media \| null` | Site logo |
| `favicon` | `Media \| null` | Site favicon |
| `defaultCurrency` | `string` | Default currency code |
| `supportedCurrencies` | `string[]` | Enabled currencies |
| `defaultLocale` | `string` | Default locale |
| `supportedLocales` | `string[]` | Enabled locales |
| `timezone` | `string` | Site timezone |
| `contactEmail` | `string \| null` | Contact email |
| `contactPhone` | `string \| null` | Contact phone |
| `address` | `string \| null` | Business address |
| `socialLinks` | `SocialLink[]` | Social media links |

---

### `AuthSettingsProvider`

Provides authentication configuration.

```typescript
import { AuthSettingsProvider } from '@bunyaan/asaas/providers'
```

#### Context Values (via `useAuthSettings()`)

| Value | Type | Description |
|-------|------|-------------|
| `allowRegistration` | `boolean` | New user registration enabled |
| `requireEmailVerification` | `boolean` | Email verification required |
| `allowGuestCheckout` | `boolean` | Guest checkout enabled |
| `allowGuestBooking` | `boolean` | Guest booking enabled |
| `twoFactorEnabled` | `boolean` | 2FA available |
| `passkeysEnabled` | `boolean` | Passkey login available |

#### Example

```tsx
function CheckoutGuard({ children }) {
  const { isLoggedIn } = useAuth()
  const { allowGuestCheckout } = useAuthSettings()
  
  if (!isLoggedIn && !allowGuestCheckout) {
    return <LoginPrompt />
  }
  
  return <>{children}</>
}
```

---

### `PaymentSettingsProvider`

Provides payment gateway configuration.

```typescript
import { PaymentSettingsProvider } from '@bunyaan/asaas/providers'
```

#### Context Values (via `usePaymentSettings()`)

| Value | Type | Description |
|-------|------|-------------|
| `stripeEnabled` | `boolean` | Stripe active |
| `stripePublishableKey` | `string \| null` | Stripe publishable key |
| `paypalEnabled` | `boolean` | PayPal active |
| `paypalClientId` | `string \| null` | PayPal client ID |
| `codEnabled` | `boolean` | Cash on delivery active |
| `enabledMethods` | `string[]` | All enabled methods |

---

## Page URL Provider

### `PageUrlsProvider`

Provides page URL mappings.

```typescript
import { PageUrlsProvider } from '@bunyaan/asaas/providers'
```

#### Context Values (via `usePageUrls()`)

| Value | Type | Description |
|-------|------|-------------|
| `home` | `string` | Home page URL |
| `cart` | `string` | Cart page URL |
| `checkout` | `string` | Checkout page URL |
| `account` | `string` | Account page URL |
| `login` | `string` | Login page URL |
| `signup` | `string` | Signup page URL |
| `services` | `string` | Services listing URL |
| `booking` | `string` | Booking page URL |
| `products` | `string` | Products listing URL |
| `blog` | `string` | Blog listing URL |
| `contact` | `string` | Contact page URL |
| `search` | `string` | Search page URL |

#### Example

```tsx
function Navigation() {
  const urls = usePageUrls()
  const { t } = useLocale()
  
  return (
    <nav>
      <a href={urls.home}>{t('nav.home', 'Home')}</a>
      <a href={urls.services}>{t('nav.services', 'Services')}</a>
      <a href={urls.booking}>{t('nav.booking', 'Book Now')}</a>
      <a href={urls.contact}>{t('nav.contact', 'Contact')}</a>
    </nav>
  )
}
```

---

## Frontend Edit Provider

### `FrontendEditProvider`

Provides frontend editing context for inline content editing.

```typescript
import { FrontendEditProvider } from '@bunyaan/asaas/frontend-editor'
```

#### Props

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `pageId` | `string` | Yes | Current page ID |
| `locale` | `string` | Yes | Current locale |
| `children` | `ReactNode` | Yes | Child components |

#### Context Values (via `useFrontendEdit()`)

| Value | Type | Description |
|-------|------|-------------|
| `isEditing` | `boolean` | Edit mode active |
| `canEdit` | `boolean` | User has edit permission |
| `pageId` | `string \| null` | Page being edited |
| `locale` | `string` | Edit locale |
| `startEdit` | `() => void` | Enter edit mode |
| `stopEdit` | `() => void` | Exit edit mode |
| `saveChanges` | `() => Promise<void>` | Save pending changes |
| `discardChanges` | `() => void` | Discard changes |
| `hasChanges` | `boolean` | Unsaved changes exist |

#### Example

```tsx
function EditToolbar() {
  const { canEdit, isEditing, startEdit, stopEdit, saveChanges, hasChanges } = useFrontendEdit()
  
  if (!canEdit) return null
  
  return (
    <div className="fixed bottom-4 right-4 flex gap-2">
      {isEditing ? (
        <>
          <button onClick={saveChanges} disabled={!hasChanges}>
            Save
          </button>
          <button onClick={stopEdit}>Cancel</button>
        </>
      ) : (
        <button onClick={startEdit}>Edit Page</button>
      )}
    </div>
  )
}
```

---

## Notification Provider

### `NotificationProvider`

Provides realtime notifications.

```typescript
import { NotificationProvider } from '@bunyaan/asaas/notifications'
```

#### Context Values (via `useNotifications()`)

| Value | Type | Description |
|-------|------|-------------|
| `notifications` | `Notification[]` | All notifications |
| `unreadCount` | `number` | Unread notification count |
| `markAsRead` | `(id: string) => void` | Mark single as read |
| `markAllAsRead` | `() => void` | Mark all as read |
| `dismiss` | `(id: string) => void` | Dismiss notification |

#### Notification Type

```typescript
interface Notification {
  id: string
  title: string
  message: string
  type: 'info' | 'success' | 'warning' | 'error'
  read: boolean
  createdAt: string
  action?: {
    label: string
    url: string
  }
}
```

#### Example

```tsx
function NotificationBell() {
  const { notifications, unreadCount, markAllAsRead } = useNotifications()
  const [open, setOpen] = useState(false)
  
  return (
    <div>
      <button onClick={() => setOpen(!open)}>
        🔔 {unreadCount > 0 && <span>{unreadCount}</span>}
      </button>
      
      {open && (
        <div className="dropdown">
          <button onClick={markAllAsRead}>Mark all read</button>
          {notifications.map(n => (
            <div key={n.id} className={n.read ? 'opacity-50' : ''}>
              <strong>{n.title}</strong>
              <p>{n.message}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
```

---

← [Back to Documentation](../README.md)
