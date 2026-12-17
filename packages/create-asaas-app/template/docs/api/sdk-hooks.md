← [Back to Documentation](../README.md)

---

# SDK Hooks

React hooks for building custom UIs with Asaas.

## Main SDK Hook

### `useAsaas()`

The primary hook for accessing Asaas functionality.

```typescript
import { useAsaas } from '@bunyaan/asaas/sdk'

const {
  // User & Auth
  user,
  isLoggedIn,
  
  // Locale
  locale,
  dir,
  t,
  
  // Theme
  theme,
  isDark,
  
  // Currency
  currency,
  formatPrice,
  
  // Cart
  cart,
  addToCart,
  
  // Settings
  settings,
  urls,
} = useAsaas()
```

**Returns:**
- `user` — Current user object or `null`
- `isLoggedIn` — Boolean login status
- `locale` — Current locale code (e.g., `'en'`)
- `dir` — Text direction (`'ltr'` or `'rtl'`)
- `t(key, fallback?)` — Translation function
- `theme` — Theme data object
- `isDark` — Boolean dark mode status
- `currency` — Current currency code
- `formatPrice(amount)` — Format price for display
- `cart` — Cart state and items
- `addToCart(item)` — Add item to cart
- `settings` — App settings
- `urls` — Page URL mappings

---

## Locale Hooks

### `useLocale()`

Access locale and translation context.

```typescript
import { useLocale } from '@bunyaan/asaas/providers'

const {
  locale,           // 'en' | 'ar' | ...
  dir,              // 'ltr' | 'rtl'
  t,                // Translation function
  setLocale,        // Switch locale
  formatDate,       // Date formatter
  formatCurrency,   // Currency formatter
  formatNumber,     // Number formatter
} = useLocale()
```

**`t(key, fallback?)`**
```typescript
t('common.search')           // Returns translation or key
t('common.search', 'Search') // Returns translation or fallback
```

**`formatDate(date, options?)`**
```typescript
formatDate(new Date())                    // "December 17, 2024"
formatDate(new Date(), { dateStyle: 'short' }) // "12/17/24"
```

**`formatCurrency(amount, currency?)`**
```typescript
formatCurrency(2999)        // "£29.99" (uses current currency)
formatCurrency(2999, 'USD') // "$29.99"
```

---

## Theme Hooks

### `useTheme()`

Access theme state and controls.

```typescript
import { useTheme } from '@bunyaan/asaas/providers'

const {
  themeMode,        // 'light' | 'dark' | undefined
  isDark,           // boolean
  palette,          // { primary, secondary, ... }
  toggleTheme,      // Switch light/dark
  setThemeMode,     // Set specific mode
} = useTheme()
```

**`palette`** object:
```typescript
{
  primary: '#3b82f6',
  secondary: '#6366f1',
  accent: '#f59e0b',
  background: '#ffffff',
  surface: '#f8fafc',
  textPrimary: '#0f172a',
  textSecondary: '#64748b',
  border: '#e2e8f0',
}
```

---

## Cart Hooks

### `useCart()`

Manage shopping cart state.

```typescript
import { useCart } from '@bunyaan/asaas/providers'

const {
  items,            // CartItem[]
  itemCount,        // Total items
  total,            // Cart total (smallest units)
  addItem,          // Add to cart
  removeItem,       // Remove from cart
  updateQuantity,   // Change quantity
  clearCart,        // Empty cart
  isOpen,           // Drawer state
  openCart,         // Open drawer
  closeCart,        // Close drawer
} = useCart()
```

**`addItem(item)`**
```typescript
addItem({
  id: 'product-123',
  title: 'Widget',
  price: 2999, // smallest units
  quantity: 1,
  image: { url: '/image.jpg' },
})
```

---

## Flow Hooks

### `useBookingFlow()`

Manage booking wizard state.

```typescript
import { useBookingFlow } from '@bunyaan/asaas/sdk'

const {
  // Data
  services,
  resources,
  availableSlots,
  
  // Selection
  selectedService,
  setSelectedService,
  selectedResource,
  setSelectedResource,
  selectedDate,
  setSelectedDate,
  selectedSlot,
  setSelectedSlot,
  
  // Customer
  customerDetails,
  setCustomerDetails,
  
  // Actions
  confirmBooking,
  isProcessing,
  error,
} = useBookingFlow()
```

### `useCheckoutFlow()`

Manage checkout state.

```typescript
import { useCheckoutFlow } from '@bunyaan/asaas/sdk'

const {
  step,
  setStep,
  shippingAddress,
  setShippingAddress,
  billingAddress,
  setBillingAddress,
  shippingMethod,
  setShippingMethod,
  paymentMethod,
  setPaymentMethod,
  placeOrder,
  isProcessing,
} = useCheckoutFlow()
```

### `useCatalog()`

Browse products and services.

```typescript
import { useCatalog } from '@bunyaan/asaas/sdk'

const {
  products,
  services,
  categories,
  isLoading,
  fetchProducts,
  fetchServices,
  filterByCategory,
} = useCatalog()
```

---

## Auth Hooks

### `useAuth()`

Access authentication state.

```typescript
import { useAuth } from '@bunyaan/asaas/providers'

const {
  user,
  isLoggedIn,
  isLoading,
  login,
  logout,
  register,
} = useAuth()
```

### `useAuthSettings()`

Access auth configuration.

```typescript
import { useAuthSettings } from '@bunyaan/asaas/providers'

const {
  allowRegistration,
  requireEmailVerification,
  allowGuestCheckout,
  twoFactorEnabled,
} = useAuthSettings()
```

---

## Settings Hooks

### `useAppSettings()`

Access website settings.

```typescript
import { useAppSettings } from '@bunyaan/asaas/providers'

const settings = useAppSettings()
// settings.siteName, settings.logo, settings.defaultCurrency, etc.
```

### `usePageUrls()`

Access page URL mappings.

```typescript
import { usePageUrls } from '@bunyaan/asaas/providers'

const urls = usePageUrls()
// urls.cart, urls.checkout, urls.account, urls.login, etc.
```

---

## Frontend Editor Hooks

### `useFrontendEdit()`

Access frontend editor context.

```typescript
import { useFrontendEdit } from '@bunyaan/asaas/frontend-editor'

const {
  isEditing,
  canEdit,
  pageId,
  locale,
} = useFrontendEdit()
```

---

## Social Hooks

### `useSocialEngagement()`

Access social features.

```typescript
import { useSocialEngagement } from '@bunyaan/asaas/sdk'

const {
  favorites,
  reviews,
  addFavorite,
  removeFavorite,
  submitReview,
} = useSocialEngagement()
```

---

## Site Search Hook

### `useSiteSearch()`

Perform site-wide search.

```typescript
import { useSiteSearch } from '@bunyaan/asaas/sdk'

const {
  results,
  isLoading,
  search,
  clearResults,
} = useSiteSearch()

// Trigger search
search('consultation')
```

---

## Gamification Hook

### `useGamification()`

Access user gamification data.

```typescript
import { useGamification } from '@bunyaan/asaas/gamification'

const {
  points,
  level,
  badges,
  activities,
} = useGamification()
```

---

← [Back to Documentation](../README.md)
