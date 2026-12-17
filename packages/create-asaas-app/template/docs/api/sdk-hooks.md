← [Back to Documentation](../README.md)

---

# SDK Hooks

React hooks for building custom UIs with Asaas. All hooks must be used within components wrapped by Asaas providers.

---

## Main SDK Hook

### `useAsaas()`

The primary hook for accessing all Asaas functionality in a single call. This is a convenience wrapper that combines multiple specialized hooks.

```typescript
import { useAsaas } from '@bunyaan/asaas/sdk'
```

#### Returns

| Property | Type | Description |
|----------|------|-------------|
| `user` | `User \| null` | Current authenticated user object, or `null` if not logged in. Contains `id`, `email`, `firstName`, `lastName`, `role`, `profile`, etc. |
| `isLoggedIn` | `boolean` | `true` if user is authenticated, `false` otherwise |
| `locale` | `string` | Current locale code (e.g., `'en'`, `'ar'`, `'it'`) |
| `dir` | `'ltr' \| 'rtl'` | Text direction based on current locale |
| `t` | `(key: string, fallback?: string) => string` | Translation function |
| `theme` | `ThemeData` | Full theme configuration object |
| `isDark` | `boolean` | `true` if dark mode is active |
| `currency` | `string` | Current currency code (e.g., `'USD'`, `'GBP'`) |
| `formatPrice` | `(amount: number, currency?: string) => string` | Price formatting function |
| `cart` | `CartState` | Cart state including items, total, etc. |
| `addToCart` | `(item: CartItem) => void` | Function to add items to cart |
| `settings` | `AppSettings` | Website settings (siteName, logo, etc.) |
| `urls` | `PageUrls` | URL mappings for pages (cart, checkout, etc.) |

#### Example

```tsx
function ProductCard({ product }) {
  const { 
    isLoggedIn, 
    formatPrice, 
    addToCart, 
    t, 
    dir,
    isDark 
  } = useAsaas()

  return (
    <div dir={dir} className={isDark ? 'bg-gray-900' : 'bg-white'}>
      <h3>{product.title}</h3>
      <p>{formatPrice(product.price)}</p>
      
      <button onClick={() => addToCart({
        id: product.id,
        title: product.title,
        price: product.price,
        quantity: 1,
      })}>
        {t('shop.addToCart', 'Add to Cart')}
      </button>
      
      {!isLoggedIn && (
        <p>{t('shop.loginForDiscount', 'Login for member discount')}</p>
      )}
    </div>
  )
}
```

#### When to Use

Use `useAsaas()` when you need multiple pieces of Asaas state in one component. For single-purpose access (e.g., only locale), use the specialized hooks below for better tree-shaking and clearer intent.

---

## Locale Hooks

### `useLocale()`

Access locale, text direction, and translation/formatting functions.

```typescript
import { useLocale } from '@bunyaan/asaas/providers'
```

#### Returns

| Property | Type | Description |
|----------|------|-------------|
| `locale` | `string` | Current locale code (e.g., `'en'`, `'ar'`, `'it'`) |
| `dir` | `'ltr' \| 'rtl'` | Text direction. `'rtl'` for Arabic, Hebrew, Persian, Urdu; `'ltr'` for others |
| `t` | `(key: string, fallback?: string) => string` | Translation lookup function |
| `setLocale` | `(locale: string) => void` | Switch to a different locale. Triggers page reload by default |
| `formatDate` | `(date: Date \| string, options?: Intl.DateTimeFormatOptions) => string` | Locale-aware date formatting |
| `formatCurrency` | `(amount: number, currency?: string) => string` | Locale-aware currency formatting |
| `formatNumber` | `(value: number, options?: Intl.NumberFormatOptions) => string` | Locale-aware number formatting |

#### `t(key, fallback?)` - Translation Function

Looks up a translation by dot-notation key. Returns the translation if found, otherwise returns the fallback (or the key itself if no fallback provided).

**Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `key` | `string` | Yes | Dot-notation key (e.g., `'booking.selectService'`) |
| `fallback` | `string` | No | Fallback text if translation not found |

**Returns:** `string` - The translated text

```typescript
t('common.search')           // Returns translation or 'common.search'
t('common.search', 'Search') // Returns translation or 'Search'
t('booking.confirm', 'Confirm Booking') // Returns 'تأكيد الحجز' in Arabic
```

#### `formatDate(date, options?)` - Date Formatting

Formats a date according to the current locale.

**Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `date` | `Date \| string` | Yes | Date to format |
| `options` | `Intl.DateTimeFormatOptions` | No | Formatting options |

**Returns:** `string` - Formatted date string

```typescript
formatDate(new Date())
// English: "December 17, 2024"
// Arabic: "١٧ ديسمبر ٢٠٢٤"

formatDate(new Date(), { dateStyle: 'short' })
// English: "12/17/24"

formatDate(new Date(), { weekday: 'long', month: 'long', day: 'numeric' })
// English: "Tuesday, December 17"
// Arabic: "الثلاثاء، ١٧ ديسمبر"
```

#### `formatCurrency(amount, currency?)` - Currency Formatting

Formats a number as currency. Amount should be in **smallest units** (cents/pence).

**Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `amount` | `number` | Yes | Amount in smallest units (e.g., 2999 = $29.99) |
| `currency` | `string` | No | Currency code. Defaults to current currency |

**Returns:** `string` - Formatted currency string

```typescript
formatCurrency(2999)        // "£29.99" (uses current currency)
formatCurrency(2999, 'USD') // "$29.99"
formatCurrency(2999, 'EUR') // "€29.99"
formatCurrency(3000, 'JPY') // "¥3,000" (JPY has no decimal places)
```

#### `formatNumber(value, options?)` - Number Formatting

Formats a number according to locale conventions.

**Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `value` | `number` | Yes | Number to format |
| `options` | `Intl.NumberFormatOptions` | No | Formatting options |

**Returns:** `string` - Formatted number string

```typescript
formatNumber(1234567.89)
// English: "1,234,567.89"
// Arabic: "١٬٢٣٤٬٥٦٧٫٨٩"
// German: "1.234.567,89"

formatNumber(0.75, { style: 'percent' })
// "75%"
```

#### Example

```tsx
function BookingConfirmation({ booking }) {
  const { locale, dir, t, formatDate, formatCurrency } = useLocale()

  return (
    <div dir={dir}>
      <h1>{t('booking.confirmed', 'Booking Confirmed!')}</h1>
      
      <dl>
        <dt>{t('booking.date', 'Date')}</dt>
        <dd>{formatDate(booking.date, { dateStyle: 'full' })}</dd>
        
        <dt>{t('booking.time', 'Time')}</dt>
        <dd>{booking.time}</dd>
        
        <dt>{t('booking.deposit', 'Deposit Paid')}</dt>
        <dd>{formatCurrency(booking.depositAmount)}</dd>
      </dl>
    </div>
  )
}
```

#### When to Use

Use `useLocale()` when building:
- Multi-language UI components
- RTL-aware layouts
- Date/time displays
- Number/currency formatting
- Language switchers

---

## Theme Hooks

### `useTheme()`

Access theme state, color palette, and theme switching controls.

```typescript
import { useTheme } from '@bunyaan/asaas/providers'
```

#### Returns

| Property | Type | Description |
|----------|------|-------------|
| `themeMode` | `'light' \| 'dark' \| undefined` | Current theme mode. `undefined` during SSR/hydration |
| `isDark` | `boolean` | `true` if dark mode is active, `false` otherwise |
| `palette` | `ThemePalette` | Active color palette object |
| `toggleTheme` | `() => void` | Switches between light and dark mode |
| `setThemeMode` | `(mode: 'light' \| 'dark') => void` | Sets a specific theme mode |

#### `palette` Object Structure

The palette contains resolved CSS color values for the current theme:

```typescript
interface ThemePalette {
  primary: string         // Primary brand color (e.g., '#3b82f6')
  primaryForeground: string // Text on primary (e.g., '#ffffff')
  secondary: string       // Secondary brand color
  secondaryForeground: string
  accent: string          // Accent color for highlights
  accentForeground: string
  background: string      // Page background (e.g., '#ffffff' light, '#0f172a' dark)
  foreground: string      // Primary text color
  card: string            // Card/container background
  cardForeground: string  // Card text color
  muted: string           // Muted/subtle background
  mutedForeground: string // Muted text (secondary text)
  border: string          // Border color
  input: string           // Input field background
  ring: string            // Focus ring color
  destructive: string     // Error/delete actions
  destructiveForeground: string
  success: string         // Success states
  successForeground: string
  warning: string         // Warning states
  warningForeground: string
}
```

#### Example

```tsx
function ThemedCard({ children }) {
  const { isDark, palette, toggleTheme } = useTheme()

  return (
    <div style={{
      backgroundColor: palette.card,
      color: palette.cardForeground,
      borderColor: palette.border,
      borderWidth: 1,
      borderStyle: 'solid',
      borderRadius: 12,
      padding: 24,
    }}>
      {children}
      
      <button 
        onClick={toggleTheme}
        style={{ color: palette.primary }}
      >
        {isDark ? '☀️ Light Mode' : '🌙 Dark Mode'}
      </button>
    </div>
  )
}
```

#### Using with Tailwind CSS

For Tailwind projects, use semantic token classes instead of inline styles:

```tsx
function ThemedCard({ children }) {
  const { isDark, toggleTheme } = useTheme()

  return (
    <div className="bg-card text-card-foreground border border-border rounded-xl p-6">
      {children}
      
      <button 
        onClick={toggleTheme}
        className="text-primary hover:text-primary/80"
      >
        {isDark ? '☀️ Light Mode' : '🌙 Dark Mode'}
      </button>
    </div>
  )
}
```

#### When to Use

Use `useTheme()` when:
- Building theme-aware custom components
- Creating theme toggle buttons
- Applying dynamic colors (not covered by Tailwind classes)
- Checking current theme for conditional rendering

---

## Currency Hooks

### `useCurrency()`

Access currency state and price formatting.

```typescript
import { useCurrency } from '@bunyaan/asaas/providers'
```

#### Returns

| Property | Type | Description |
|----------|------|-------------|
| `currency` | `string` | Current currency code (e.g., `'USD'`, `'GBP'`, `'EUR'`) |
| `setCurrency` | `(currency: string) => void` | Switch to a different currency |
| `supportedCurrencies` | `string[]` | Array of enabled currency codes |
| `formatPrice` | `(amount: number, currency?: string) => string` | Format price for display |

#### `formatPrice(amount, currency?)` - Price Formatting

Formats an amount in smallest units to a display string.

**Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `amount` | `number` | Yes | Price in smallest units (cents/pence) |
| `currency` | `string` | No | Override currency. Uses current currency if not provided |

**Returns:** `string` - Formatted price (e.g., "$29.99", "£23.99", "¥3,000")

```typescript
const { formatPrice, currency } = useCurrency()

// Current currency is GBP
formatPrice(2999)          // "£29.99"
formatPrice(2999, 'USD')   // "$29.99"
formatPrice(2999, 'EUR')   // "€29.99"
formatPrice(3000, 'JPY')   // "¥3,000" (zero-decimal currency)
```

#### Example

```tsx
function PriceDisplay({ product }) {
  const { currency, setCurrency, supportedCurrencies, formatPrice } = useCurrency()

  return (
    <div>
      <p className="text-2xl font-bold">
        {formatPrice(product.price)}
      </p>
      
      {product.compareAtPrice && (
        <p className="text-muted-foreground line-through">
          {formatPrice(product.compareAtPrice)}
        </p>
      )}
      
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

#### When to Use

Use `useCurrency()` when:
- Displaying product/service prices
- Building currency switchers
- Converting between currencies
- Formatting monetary values

---

## Cart Hooks

### `useCart()`

Manage shopping cart state and operations.

```typescript
import { useCart } from '@bunyaan/asaas/providers'
```

#### Returns

| Property | Type | Description |
|----------|------|-------------|
| `items` | `CartItem[]` | Array of items in cart |
| `itemCount` | `number` | Total number of items (sum of quantities) |
| `total` | `number` | Cart total in smallest units (cents/pence) |
| `isEmpty` | `boolean` | `true` if cart has no items |
| `addItem` | `(item: AddCartItemInput) => void` | Add item to cart |
| `removeItem` | `(itemId: string) => void` | Remove item from cart |
| `updateQuantity` | `(itemId: string, quantity: number) => void` | Update item quantity |
| `clearCart` | `() => void` | Remove all items |
| `isOpen` | `boolean` | Cart drawer open state |
| `openCart` | `() => void` | Open cart drawer |
| `closeCart` | `() => void` | Close cart drawer |

#### `CartItem` Type

```typescript
interface CartItem {
  id: string              // Unique item ID (product ID + variant)
  productId: string       // Product ID
  variantId?: string      // Variant ID if applicable
  title: string           // Product title
  variantTitle?: string   // Variant title (e.g., "Large, Blue")
  price: number           // Unit price in smallest units
  quantity: number        // Quantity in cart
  image?: {               // Product image
    url: string
    alt?: string
  }
  metadata?: Record<string, any> // Additional data
}
```

#### `addItem(item)` - Add to Cart

Adds an item to the cart. If item already exists (same `id`), increases quantity.

**Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `item` | `AddCartItemInput` | Yes | Item to add |

```typescript
interface AddCartItemInput {
  id: string              // Unique identifier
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
function ProductPage({ product, selectedVariant }) {
  const { 
    items, 
    itemCount, 
    total, 
    addItem, 
    removeItem,
    updateQuantity,
    openCart 
  } = useCart()
  const { formatPrice } = useCurrency()

  const handleAddToCart = () => {
    addItem({
      id: selectedVariant ? `${product.id}-${selectedVariant.id}` : product.id,
      productId: product.id,
      variantId: selectedVariant?.id,
      title: product.title,
      variantTitle: selectedVariant?.title,
      price: selectedVariant?.price || product.price,
      quantity: 1,
      image: product.image,
    })
    openCart() // Show cart drawer
  }

  // Check if already in cart
  const inCart = items.find(i => i.productId === product.id)

  return (
    <div>
      <h1>{product.title}</h1>
      <p>{formatPrice(product.price)}</p>
      
      {inCart ? (
        <div className="flex items-center gap-2">
          <button onClick={() => updateQuantity(inCart.id, inCart.quantity - 1)}>
            -
          </button>
          <span>{inCart.quantity}</span>
          <button onClick={() => updateQuantity(inCart.id, inCart.quantity + 1)}>
            +
          </button>
          <button onClick={() => removeItem(inCart.id)}>Remove</button>
        </div>
      ) : (
        <button onClick={handleAddToCart}>Add to Cart</button>
      )}
      
      <p>Cart: {itemCount} items • {formatPrice(total)}</p>
    </div>
  )
}
```

#### When to Use

Use `useCart()` when:
- Building product pages with add-to-cart functionality
- Creating cart summary displays
- Building cart drawer/page components
- Managing cart item quantities

---

## Auth Hooks

### `useAuth()`

Access authentication state and auth operations.

```typescript
import { useAuth } from '@bunyaan/asaas/providers'
```

#### Returns

| Property | Type | Description |
|----------|------|-------------|
| `user` | `User \| null` | Current user object or `null` if not authenticated |
| `isLoggedIn` | `boolean` | `true` if user is authenticated |
| `isLoading` | `boolean` | `true` during auth state check (SSR hydration) |
| `login` | `(credentials: LoginInput) => Promise<LoginResult>` | Login function |
| `logout` | `() => Promise<void>` | Logout function |
| `register` | `(data: RegisterInput) => Promise<RegisterResult>` | Registration function |

#### `User` Type

```typescript
interface User {
  id: string
  email: string
  firstName?: string
  lastName?: string
  phone?: string
  role: 'customer' | 'editor' | 'admin'
  emailVerified: boolean
  twoFactorEnabled: boolean
  profile?: {
    avatar?: Media
    bio?: string
    preferences?: Record<string, any>
  }
  createdAt: string
  updatedAt: string
}
```

#### `login(credentials)` - User Login

**Parameters:**
```typescript
interface LoginInput {
  email: string
  password: string
  rememberMe?: boolean
}
```

**Returns:**
```typescript
interface LoginResult {
  success: boolean
  user?: User
  error?: string
  requiresTwoFactor?: boolean
}
```

#### `register(data)` - User Registration

**Parameters:**
```typescript
interface RegisterInput {
  email: string
  password: string
  firstName?: string
  lastName?: string
  phone?: string
}
```

**Returns:**
```typescript
interface RegisterResult {
  success: boolean
  user?: User
  error?: string
  requiresVerification?: boolean
}
```

#### Example

```tsx
function AccountHeader() {
  const { user, isLoggedIn, isLoading, logout } = useAuth()
  const { t } = useLocale()

  if (isLoading) {
    return <div>Loading...</div>
  }

  if (!isLoggedIn) {
    return (
      <div>
        <a href="/login">{t('auth.login', 'Log In')}</a>
        <a href="/signup">{t('auth.signup', 'Sign Up')}</a>
      </div>
    )
  }

  return (
    <div>
      <span>
        {t('auth.hello', 'Hello')}, {user.firstName || user.email}
      </span>
      <a href="/account">{t('auth.myAccount', 'My Account')}</a>
      <button onClick={logout}>
        {t('auth.logout', 'Log Out')}
      </button>
    </div>
  )
}
```

#### When to Use

Use `useAuth()` when:
- Building login/signup forms
- Showing user-specific UI
- Protecting routes/features
- Displaying user information

---

### `useAuthSettings()`

Access authentication configuration (not user state).

```typescript
import { useAuthSettings } from '@bunyaan/asaas/providers'
```

#### Returns

| Property | Type | Description |
|----------|------|-------------|
| `allowRegistration` | `boolean` | Whether new user registration is enabled |
| `requireEmailVerification` | `boolean` | Whether email must be verified before login |
| `allowGuestCheckout` | `boolean` | Whether guests can checkout without account |
| `allowGuestBooking` | `boolean` | Whether guests can make bookings |
| `twoFactorEnabled` | `boolean` | Whether 2FA is available |
| `passkeysEnabled` | `boolean` | Whether passkey login is available |

#### Example

```tsx
function CheckoutGuard({ children }) {
  const { isLoggedIn } = useAuth()
  const { allowGuestCheckout } = useAuthSettings()

  if (!isLoggedIn && !allowGuestCheckout) {
    return (
      <div>
        <p>Please log in to continue checkout.</p>
        <a href="/login?redirect=/checkout">Log In</a>
      </div>
    )
  }

  return <>{children}</>
}
```

---

## Booking Hooks

### `useBookingFlow()`

Manage booking wizard state and operations.

```typescript
import { useBookingFlow } from '@bunyaan/asaas/sdk'
```

#### Returns

| Property | Type | Description |
|----------|------|-------------|
| `services` | `Service[]` | Available services |
| `resources` | `Resource[]` | Available resources (doctors, rooms, etc.) |
| `availableSlots` | `TimeSlot[]` | Available time slots for selected date/resource |
| `selectedService` | `Service \| null` | Currently selected service |
| `setSelectedService` | `(service: Service) => void` | Select a service |
| `selectedResource` | `Resource \| null` | Currently selected resource |
| `setSelectedResource` | `(resource: Resource) => void` | Select a resource |
| `selectedDate` | `string \| null` | Selected date (YYYY-MM-DD format) |
| `setSelectedDate` | `(date: string) => void` | Select a date |
| `selectedSlot` | `TimeSlot \| null` | Selected time slot |
| `setSelectedSlot` | `(slot: TimeSlot) => void` | Select a time slot |
| `customerDetails` | `CustomerDetails \| null` | Customer form data |
| `setCustomerDetails` | `(details: CustomerDetails) => void` | Set customer details |
| `goToCheckout` | `() => void` | Navigate to checkout with booking data |
| `confirmBooking` | `() => Promise<BookingResult>` | Submit the booking |
| `isLoading` | `boolean` | Loading state (fetching slots, etc.) |
| `isProcessing` | `boolean` | Processing state (submitting booking) |
| `error` | `string \| null` | Error message if any |

#### Types

```typescript
interface Service {
  id: string
  title: string
  description?: string
  duration: number         // Minutes
  depositAmount?: number   // Smallest units
  fullPrice?: number       // Smallest units
}

interface Resource {
  id: string
  name: string
  type: 'staff' | 'room' | 'equipment'
  image?: Media
}

interface TimeSlot {
  time: string         // HH:MM format
  displayTime: string  // Localized display (e.g., "10:00 AM")
  available: boolean
}

interface CustomerDetails {
  firstName: string
  lastName: string
  email: string
  phone: string
  notes?: string
}
```

#### Example

```tsx
function BookingWizard() {
  const {
    services,
    resources,
    availableSlots,
    selectedService,
    setSelectedService,
    selectedResource,
    setSelectedResource,
    selectedDate,
    setSelectedDate,
    selectedSlot,
    setSelectedSlot,
    goToCheckout,
    isLoading,
    error,
  } = useBookingFlow()
  const { t } = useLocale()
  const { formatPrice } = useCurrency()

  const [step, setStep] = useState(1)

  return (
    <div>
      {/* Step 1: Select Service */}
      {step === 1 && (
        <div>
          <h2>{t('booking.selectService', 'Select a Service')}</h2>
          {services.map(service => (
            <button
              key={service.id}
              onClick={() => {
                setSelectedService(service)
                setStep(2)
              }}
              className={selectedService?.id === service.id ? 'selected' : ''}
            >
              <h3>{service.title}</h3>
              <p>{service.duration} min</p>
              {service.depositAmount && (
                <p>{formatPrice(service.depositAmount)} deposit</p>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Step 2: Select Date & Time */}
      {step === 2 && (
        <div>
          <h2>{t('booking.selectDateTime', 'Select Date & Time')}</h2>
          
          {resources.length > 1 && (
            <div>
              <label>{t('booking.selectDoctor', 'Select Doctor')}</label>
              {resources.map(resource => (
                <button
                  key={resource.id}
                  onClick={() => setSelectedResource(resource)}
                  className={selectedResource?.id === resource.id ? 'selected' : ''}
                >
                  {resource.name}
                </button>
              ))}
            </div>
          )}

          <input
            type="date"
            value={selectedDate || ''}
            onChange={(e) => setSelectedDate(e.target.value)}
            min={new Date().toISOString().split('T')[0]}
          />

          {isLoading ? (
            <p>{t('common.loading', 'Loading...')}</p>
          ) : (
            <div className="grid grid-cols-4 gap-2">
              {availableSlots.map(slot => (
                <button
                  key={slot.time}
                  onClick={() => {
                    setSelectedSlot(slot)
                    setStep(3)
                  }}
                  disabled={!slot.available}
                >
                  {slot.displayTime}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Step 3: Confirm & Checkout */}
      {step === 3 && (
        <div>
          <h2>{t('booking.confirm', 'Confirm Booking')}</h2>
          <dl>
            <dt>Service</dt>
            <dd>{selectedService?.title}</dd>
            <dt>Date</dt>
            <dd>{selectedDate}</dd>
            <dt>Time</dt>
            <dd>{selectedSlot?.displayTime}</dd>
          </dl>
          <button onClick={goToCheckout}>
            {t('booking.proceedToPayment', 'Proceed to Payment')}
          </button>
        </div>
      )}

      {error && <p className="error">{error}</p>}
    </div>
  )
}
```

#### When to Use

Use `useBookingFlow()` when:
- Building custom booking UIs
- Creating appointment scheduling interfaces
- Managing multi-step booking wizards

---

### `useBookingContext()`

Access booking data from checkout (read-only). Used in checkout to display booking summary.

```typescript
import { useBookingContext } from '@bunyaan/asaas/sdk'
```

#### Returns

| Property | Type | Description |
|----------|------|-------------|
| `selectedService` | `Service \| null` | Service being booked |
| `selectedResource` | `Resource \| null` | Resource (doctor, etc.) |
| `selectedDate` | `string \| null` | Booking date |
| `selectedSlot` | `TimeSlot \| null` | Time slot |
| `customerDetails` | `CustomerDetails \| null` | Customer info |

---

## Checkout Hooks

### `useCheckout()`

Manage checkout state and payment processing.

```typescript
import { useCheckout } from '@bunyaan/asaas/sdk'
```

#### Returns

| Property | Type | Description |
|----------|------|-------------|
| `step` | `number` | Current checkout step (1-based) |
| `setStep` | `(step: number) => void` | Navigate to step |
| `customerInfo` | `CustomerInfo \| null` | Customer information |
| `setCustomerInfo` | `(info: CustomerInfo) => void` | Set customer info |
| `shippingAddress` | `Address \| null` | Shipping address (e-commerce) |
| `setShippingAddress` | `(address: Address) => void` | Set shipping |
| `billingAddress` | `Address \| null` | Billing address |
| `setBillingAddress` | `(address: Address) => void` | Set billing |
| `paymentMethod` | `string \| null` | Selected payment method |
| `setPaymentMethod` | `(method: string) => void` | Select payment method |
| `processPayment` | `() => Promise<PaymentResult>` | Process the payment |
| `isProcessing` | `boolean` | Payment processing state |
| `error` | `string \| null` | Error message |

#### Types

```typescript
interface CustomerInfo {
  firstName: string
  lastName: string
  email: string
  phone?: string
  metadata?: Record<string, any>
}

interface Address {
  line1: string
  line2?: string
  city: string
  state?: string
  postalCode: string
  country: string
}

interface PaymentResult {
  success: boolean
  orderId?: string
  bookingId?: string
  error?: string
  redirectUrl?: string
}
```

#### When to Use

Use `useCheckout()` when building custom checkout flows for bookings or e-commerce.

---

## Frontend Editor Hooks

### `useFrontendEdit()`

Access frontend editor state for inline editing.

```typescript
import { useFrontendEdit } from '@bunyaan/asaas/frontend-editor'
```

#### Returns

| Property | Type | Description |
|----------|------|-------------|
| `isEditing` | `boolean` | `true` if edit mode is active |
| `canEdit` | `boolean` | `true` if current user has edit permission |
| `pageId` | `string \| null` | ID of page being edited |
| `locale` | `string` | Locale being edited |
| `startEdit` | `() => void` | Enter edit mode |
| `stopEdit` | `() => void` | Exit edit mode |
| `saveChanges` | `() => Promise<void>` | Save pending changes |
| `discardChanges` | `() => void` | Discard pending changes |
| `hasChanges` | `boolean` | `true` if unsaved changes exist |

#### Example

```tsx
function EditableSection({ id, initialText }) {
  const { isEditing, canEdit } = useFrontendEdit()

  return (
    <div className={cn(
      'p-4 rounded',
      isEditing && canEdit && 'ring-2 ring-primary/20'
    )}>
      {isEditing && canEdit ? (
        <EditableText value={initialText} field="text" blockId={id} />
      ) : (
        <p>{initialText}</p>
      )}
    </div>
  )
}
```

#### When to Use

Use `useFrontendEdit()` when:
- Building editable block components
- Creating custom inline editors
- Showing edit mode indicators

---

## Settings Hooks

### `useAppSettings()`

Access website settings.

```typescript
import { useAppSettings } from '@bunyaan/asaas/providers'
```

#### Returns

| Property | Type | Description |
|----------|------|-------------|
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

### `usePageUrls()`

Access page URL mappings.

```typescript
import { usePageUrls } from '@bunyaan/asaas/providers'
```

#### Returns

| Property | Type | Description |
|----------|------|-------------|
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

#### Example

```tsx
function Navigation() {
  const urls = usePageUrls()
  const { t } = useLocale()
  const { itemCount } = useCart()

  return (
    <nav>
      <a href={urls.home}>{t('nav.home', 'Home')}</a>
      <a href={urls.services}>{t('nav.services', 'Services')}</a>
      <a href={urls.booking}>{t('nav.booking', 'Book Now')}</a>
      <a href={urls.cart}>
        {t('nav.cart', 'Cart')} ({itemCount})
      </a>
      <a href={urls.account}>{t('nav.account', 'Account')}</a>
    </nav>
  )
}
```

---

## Search Hook

### `useSiteSearch()`

Perform site-wide search.

```typescript
import { useSiteSearch } from '@bunyaan/asaas/sdk'
```

#### Returns

| Property | Type | Description |
|----------|------|-------------|
| `results` | `SearchResult[]` | Search results |
| `isLoading` | `boolean` | Loading state |
| `error` | `string \| null` | Error message |
| `search` | `(query: string, options?: SearchOptions) => void` | Trigger search |
| `clearResults` | `() => void` | Clear results |

#### Types

```typescript
interface SearchResult {
  id: string
  title: string
  excerpt?: string
  url: string
  type: 'page' | 'service' | 'product' | 'post'
  image?: Media
  score: number
}

interface SearchOptions {
  collections?: string[]  // Limit to specific collections
  limit?: number          // Max results (default: 10)
}
```

#### Example

```tsx
function SearchModal() {
  const { results, isLoading, search, clearResults } = useSiteSearch()
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (query.length >= 2) {
      search(query)
    } else {
      clearResults()
    }
  }, [query])

  return (
    <div>
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search..."
      />
      
      {isLoading && <p>Searching...</p>}
      
      <ul>
        {results.map(result => (
          <li key={result.id}>
            <a href={result.url}>
              {result.image && <img src={result.image.url} alt="" />}
              <h3>{result.title}</h3>
              <p>{result.excerpt}</p>
              <span>{result.type}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}
```

---

## Social Hooks

### `useSocialEngagement()`

Access social features (favorites, reviews).

```typescript
import { useSocialEngagement } from '@bunyaan/asaas/sdk'
```

#### Returns

| Property | Type | Description |
|----------|------|-------------|
| `favorites` | `Favorite[]` | User's favorites |
| `isFavorite` | `(id: string) => boolean` | Check if item is favorited |
| `addFavorite` | `(id: string, type: string) => Promise<void>` | Add to favorites |
| `removeFavorite` | `(id: string) => Promise<void>` | Remove from favorites |
| `reviews` | `Review[]` | User's reviews |
| `submitReview` | `(data: ReviewInput) => Promise<void>` | Submit a review |

---

## Gamification Hook

### `useGamification()`

Access user gamification data.

```typescript
import { useGamification } from '@bunyaan/asaas/gamification'
```

#### Returns

| Property | Type | Description |
|----------|------|-------------|
| `points` | `number` | User's total points |
| `level` | `Level` | Current level info |
| `badges` | `Badge[]` | Earned badges |
| `activities` | `Activity[]` | Recent point-earning activities |
| `nextLevel` | `Level \| null` | Next level info |
| `pointsToNextLevel` | `number` | Points needed for next level |

---

← [Back to Documentation](../README.md)
