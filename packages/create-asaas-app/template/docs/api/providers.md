← [Back to Documentation](../README.md)

---

# Providers

React context providers from Asaas.

## Root Provider

### `Providers`

The root provider that wraps your application. Included automatically in `AsaasLayout`.

```tsx
import { Providers } from '@bunyaan/asaas/providers'

<Providers
  initialLocale="en"
  initialTheme="light"
  initialCurrency="GBP"
  settings={appSettings}
  authSettings={authSettings}
>
  {children}
</Providers>
```

**Provider hierarchy:**
```
Providers
├── AppSettingsProvider
├── AuthSettingsProvider
├── PaymentSettingsProvider
├── CurrencyProvider
├── LocaleProvider
├── ThemeProvider
├── HeaderThemeProvider
├── CartProvider
├── CheckoutProvider
├── CookieConsentProvider
└── FrontendEditProvider
```

---

## Locale Provider

### `LocaleProvider`

Provides locale context.

```tsx
import { LocaleProvider } from '@bunyaan/asaas/providers'

<LocaleProvider initialLocale="en">
  {children}
</LocaleProvider>
```

**Props:**
| Prop | Type | Description |
|------|------|-------------|
| `initialLocale` | `string` | Initial locale code |
| `translations` | `object` | Custom translations |

**Context values** (via `useLocale()`):
| Value | Type | Description |
|-------|------|-------------|
| `locale` | `string` | Current locale code |
| `dir` | `'ltr' \| 'rtl'` | Text direction |
| `t` | `function` | Translation function |
| `setLocale` | `function` | Switch locale |
| `formatDate` | `function` | Date formatter |
| `formatCurrency` | `function` | Currency formatter |
| `formatNumber` | `function` | Number formatter |

---

## Theme Provider

### `ThemeProvider`

Provides theme context.

```tsx
import { ThemeProvider } from '@bunyaan/asaas/providers'

<ThemeProvider initialMode="light" themeData={theme}>
  {children}
</ThemeProvider>
```

**Props:**
| Prop | Type | Description |
|------|------|-------------|
| `initialMode` | `'light' \| 'dark'` | Initial theme mode |
| `themeData` | `ThemeData` | Theme configuration |

**Context values** (via `useTheme()`):
| Value | Type | Description |
|-------|------|-------------|
| `themeMode` | `'light' \| 'dark'` | Current mode |
| `isDark` | `boolean` | Dark mode status |
| `palette` | `object` | Active color palette |
| `toggleTheme` | `function` | Toggle light/dark |
| `setThemeMode` | `function` | Set specific mode |

---

## Currency Provider

### `CurrencyProvider`

Provides currency context.

```tsx
import { CurrencyProvider } from '@bunyaan/asaas/providers'

<CurrencyProvider initialCurrency="GBP">
  {children}
</CurrencyProvider>
```

**Context values** (via `useCurrency()`):
| Value | Type | Description |
|-------|------|-------------|
| `currency` | `string` | Current currency code |
| `setCurrency` | `function` | Switch currency |
| `supportedCurrencies` | `string[]` | Available currencies |
| `formatPrice` | `function` | Price formatter |

---

## Cart Provider

### `CartProvider`

Provides shopping cart context.

```tsx
import { CartProvider } from '@bunyaan/asaas/providers'

<CartProvider>
  {children}
</CartProvider>
```

**Context values** (via `useCart()`):
| Value | Type | Description |
|-------|------|-------------|
| `items` | `CartItem[]` | Cart items |
| `itemCount` | `number` | Total item count |
| `total` | `number` | Cart total (smallest units) |
| `addItem` | `function` | Add item to cart |
| `removeItem` | `function` | Remove item |
| `updateQuantity` | `function` | Update item quantity |
| `clearCart` | `function` | Empty cart |
| `isOpen` | `boolean` | Drawer state |
| `openCart` | `function` | Open drawer |
| `closeCart` | `function` | Close drawer |

---

## Checkout Provider

### `CheckoutProvider`

Provides checkout flow context.

```tsx
import { CheckoutProvider } from '@bunyaan/asaas/providers'

<CheckoutProvider>
  {children}
</CheckoutProvider>
```

**Context values** (via `useCheckout()`):
| Value | Type | Description |
|-------|------|-------------|
| `step` | `number` | Current step |
| `setStep` | `function` | Navigate to step |
| `shippingAddress` | `Address` | Shipping address |
| `billingAddress` | `Address` | Billing address |
| `shippingMethod` | `string` | Selected shipping |
| `paymentMethod` | `string` | Selected payment |
| `placeOrder` | `function` | Submit order |
| `isProcessing` | `boolean` | Processing state |

---

## Settings Providers

### `AppSettingsProvider`

Provides website settings.

```tsx
import { AppSettingsProvider } from '@bunyaan/asaas/providers'

<AppSettingsProvider settings={settings}>
  {children}
</AppSettingsProvider>
```

**Context values** (via `useAppSettings()`):
| Value | Type | Description |
|-------|------|-------------|
| `siteName` | `string` | Site name |
| `logo` | `Media` | Site logo |
| `defaultCurrency` | `string` | Default currency |
| `supportedCurrencies` | `string[]` | Enabled currencies |
| `languages` | `string[]` | Enabled languages |
| `timezone` | `string` | Site timezone |

### `AuthSettingsProvider`

Provides auth configuration.

```tsx
import { AuthSettingsProvider } from '@bunyaan/asaas/providers'

<AuthSettingsProvider settings={authSettings}>
  {children}
</AuthSettingsProvider>
```

**Context values** (via `useAuthSettings()`):
| Value | Type | Description |
|-------|------|-------------|
| `allowRegistration` | `boolean` | Registration enabled |
| `requireEmailVerification` | `boolean` | Email verification required |
| `allowGuestCheckout` | `boolean` | Guest checkout enabled |
| `allowGuestBooking` | `boolean` | Guest booking enabled |
| `twoFactorEnabled` | `boolean` | 2FA available |

### `PaymentSettingsProvider`

Provides payment configuration.

```tsx
import { PaymentSettingsProvider } from '@bunyaan/asaas/providers'

<PaymentSettingsProvider settings={paymentSettings}>
  {children}
</PaymentSettingsProvider>
```

**Context values** (via `usePaymentSettings()`):
| Value | Type | Description |
|-------|------|-------------|
| `stripeEnabled` | `boolean` | Stripe active |
| `paypalEnabled` | `boolean` | PayPal active |
| `codEnabled` | `boolean` | Cash on delivery active |
| `enabledMethods` | `string[]` | All active methods |

---

## Page URL Provider

### `PageUrlsProvider`

Provides page URL mappings.

```tsx
import { PageUrlsProvider } from '@bunyaan/asaas/providers'

<PageUrlsProvider urls={pageUrls}>
  {children}
</PageUrlsProvider>
```

**Context values** (via `usePageUrls()`):
| Value | Type | Description |
|-------|------|-------------|
| `home` | `string` | Home page URL |
| `cart` | `string` | Cart page URL |
| `checkout` | `string` | Checkout page URL |
| `account` | `string` | Account page URL |
| `login` | `string` | Login page URL |
| `signup` | `string` | Signup page URL |
| `services` | `string` | Services page URL |
| `booking` | `string` | Booking page URL |

---

## Frontend Edit Provider

### `FrontendEditProvider`

Provides frontend editing context.

```tsx
import { FrontendEditProvider } from '@bunyaan/asaas/frontend-editor'

<FrontendEditProvider pageId={page.id} locale={locale}>
  {children}
</FrontendEditProvider>
```

**Props:**
| Prop | Type | Description |
|------|------|-------------|
| `pageId` | `string` | Current page ID |
| `locale` | `string` | Current locale |

**Context values** (via `useFrontendEdit()`):
| Value | Type | Description |
|-------|------|-------------|
| `isEditing` | `boolean` | Edit mode active |
| `canEdit` | `boolean` | User can edit |
| `pageId` | `string` | Page being edited |
| `locale` | `string` | Edit locale |

---

## Notification Provider

### `NotificationProvider`

Provides realtime notifications.

```tsx
import { NotificationProvider } from '@bunyaan/asaas/notifications'

<NotificationProvider>
  {children}
</NotificationProvider>
```

**Context values** (via `useNotifications()`):
| Value | Type | Description |
|-------|------|-------------|
| `notifications` | `Notification[]` | All notifications |
| `unreadCount` | `number` | Unread count |
| `markAsRead` | `function` | Mark as read |
| `markAllAsRead` | `function` | Mark all as read |

---

← [Back to Documentation](../README.md)
