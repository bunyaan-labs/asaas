← [Back to Documentation](../README.md)

---

# E-commerce

Set up products, cart, and checkout in your Asaas store.

## Overview

Asaas provides a complete e-commerce system:
- Product catalog with variants
- Shopping cart with drawer
- Multi-currency checkout
- Payment gateway integration
- Order management

## Admin Configuration

### Enable E-commerce

```typescript
// payload.config.ts
asaasPlugin({
  modules: {
    payments: true,
  },
})
```

### Payment Settings

1. Go to `/admin` → **Globals** → **Payment Settings**
2. Configure payment gateways:
   - **Stripe**: API keys, webhook secret
   - **PayPal**: Client ID, secret
   - **Mollie**: API key
   - **Bank Transfer**: Account details
   - **Cash on Delivery**: Enable/disable

## Products

### Creating Products

1. Go to `/admin` → **Collections** → **Products**
2. Click **Create New**
3. Fill in:
   - **Title**: Product name
   - **Description**: Product details
   - **Pricing**: Set prices for each currency
   - **Images**: Upload product photos
   - **Inventory**: Stock quantity (or infinite)
4. Save and publish

### Product Variants

For products with options (size, color):

1. Create **Variation Types** (e.g., Size, Color)
2. Add **Variation Values** (Small, Medium, Large)
3. On the product, enable variants
4. Configure variant combinations with specific prices/stock

### Pricing

Prices are set per currency in smallest units:

| Currency | Field | Example |
|----------|-------|---------|
| USD | `priceInUSD` | 2999 = $29.99 |
| GBP | `priceInGBP` | 1999 = £19.99 |
| EUR | `priceInEUR` | 2499 = €24.99 |

## Cart

### Cart Drawer

The cart drawer is included automatically in `AsaasLayout`. Access it:

```tsx
'use client'
import { useCart } from '@bunyaan/asaas/providers'

function AddToCartButton({ product }) {
  const { addItem, openCart } = useCart()
  
  const handleAdd = () => {
    addItem({
      id: product.id,
      title: product.title,
      price: product.priceInUSD,
      quantity: 1,
    })
    openCart()
  }
  
  return <button onClick={handleAdd}>Add to Cart</button>
}
```

### Cart Context

```tsx
const {
  items,           // Cart items array
  itemCount,       // Total items
  total,           // Cart total (smallest units)
  addItem,         // Add item to cart
  removeItem,      // Remove item
  updateQuantity,  // Change quantity
  clearCart,       // Empty cart
  isOpen,          // Cart drawer state
  openCart,        // Open drawer
  closeCart,       // Close drawer
} = useCart()
```

## Checkout

### Checkout Flow

```
Cart → Checkout Page
        ↓
    Contact Info
        ↓
    Shipping Address
        ↓
    Shipping Method
        ↓
    Payment Method
        ↓
    Order Confirmation
```

### Checkout Hook

```tsx
'use client'
import { useCheckout } from '@bunyaan/asaas/providers'

function CheckoutForm() {
  const {
    step,
    setStep,
    shippingAddress,
    setShippingAddress,
    shippingMethod,
    setShippingMethod,
    paymentMethod,
    setPaymentMethod,
    placeOrder,
    isProcessing,
  } = useCheckout()
  
  // Build multi-step checkout form
}
```

### Guest Checkout

Enable in Auth Settings:

1. Go to Auth Settings
2. Enable **Allow Guest Checkout**

Guests provide email at checkout without creating an account.

## Shipping

### Shipping Zones

1. Go to `/admin` → **Collections** → **Shipping Zones**
2. Create zones:
   - **Name**: e.g., "UK Mainland"
   - **Countries**: Select countries
   - **Methods**: Add shipping methods

### Shipping Methods

| Type | Description |
|------|-------------|
| **Flat Rate** | Fixed price per order |
| **Free Over Threshold** | Free shipping above amount |
| **Weight-Based** | Price per kg |
| **Percentage** | % of order total |

### Shipping in Code

```tsx
import { calculateDeliveryOptions } from '@bunyaan/asaas/ecommerce'

const options = await calculateDeliveryOptions({
  country: 'GB',
  items: cartItems,
  currency: 'GBP',
})
```

## Payment Gateways

### Stripe

```env
STRIPE_SECRET_KEY=sk_live_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

Supports:
- Card payments
- Apple Pay / Google Pay
- Klarna, Afterpay

### PayPal

```env
PAYPAL_CLIENT_ID=...
PAYPAL_CLIENT_SECRET=...
```

### Processing Payments

```tsx
'use client'
import { PaymentMethodTabs } from '@bunyaan/asaas/payments'

function PaymentSection() {
  return (
    <PaymentMethodTabs
      amount={total}
      currency={currency}
      onSuccess={handleSuccess}
      onError={handleError}
    />
  )
}
```

## Orders

### Order Status

| Status | Meaning |
|--------|---------|
| `pending` | Order placed, awaiting payment |
| `paid` | Payment received |
| `processing` | Being prepared |
| `shipped` | In transit |
| `delivered` | Received by customer |
| `cancelled` | Cancelled |
| `refunded` | Payment refunded |

### Order Notifications

Automatic emails sent for:
- Order confirmation
- Payment received
- Shipping update
- Delivery confirmation

## Inventory

### Stock Management

- **Infinite Inventory**: Never runs out
- **Track Quantity**: Decrements on purchase
- **Low Stock Warning**: Admin notification

```typescript
// Check availability
import { isProductSellable } from '@bunyaan/asaas/ecommerce'

const canSell = isProductSellable(product)
```

## Best Practices

1. **Set prices in all currencies**: Even with auto-conversion
2. **Configure shipping zones**: Cover all target countries
3. **Test checkout flow**: Verify all payment methods
4. **Enable order notifications**: Keep customers informed
5. **Monitor inventory**: Set up low-stock alerts

## Related

- [Currency Guide](./currency.md) — Multi-currency setup
- [Bookings Guide](./bookings.md) — Service-based commerce
- [Notifications Guide](./notifications.md) — Order emails

---

← [Back to Documentation](../README.md)
