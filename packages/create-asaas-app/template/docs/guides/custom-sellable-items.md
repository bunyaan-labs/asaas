[← Back to Feature Guides](../README.md#-feature-guides)

---

# Custom Sellable Items & Cart Integration

Make any collection sellable through Asaas checkout using the PayableItem interface.

---

## Overview

Asaas provides a **polymorphic commerce system** that lets you sell anything — not just products. Courses, event tickets, memberships, digital downloads, consulting packages — any collection can become sellable with multi-currency pricing and full checkout integration.

**Key concepts:**
- **PayableItem Interface**: Universal contract for sellable items
- **payableFields()**: Field generator that adds pricing to any collection
- **Cart Integration**: Add custom items to the Asaas cart
- **Checkout Flow**: Use existing checkout for custom collections

---

## What's Included Out-of-the-Box

| Feature | Description | Usage |
|---------|-------------|-------|
| **PayableItem Contract** | Universal interface for sellable items | Implement for custom collections |
| **payableFields()** | Multi-currency pricing fields generator | Add to collection schema |
| **Payable Registry** | Automatic collection registration | Register adapters |
| **Cart Integration** | Add any PayableItem to cart | `useCart().addItem()` |
| **Checkout Flow** | Unified checkout for all item types | Built-in |
| **Price Resolution** | Automatic currency conversion | `getItemPrice()` |
| **Mixed Carts** | Physical + digital + services together | Built-in handling |

**To create sellable items:** Add `payableFields()` to your collection, register an adapter, use in cart.

---

## The PayableItem Interface

Every sellable item in Asaas conforms to the `PayableItem` contract:

```typescript
interface PayableItem {
  // Identification
  id: string                    // Document ID
  collection: string            // Payload collection slug
  type: PayableItemType         // 'product' | 'service' | 'course' | custom
  
  // Display
  title: string                 // Item name
  subtitle?: string             // Optional secondary text
  imageUrl?: string | null      // Thumbnail URL
  
  // Pricing (in smallest currency units)
  unitAmount: number            // Price in cents/pence/fils
  compareAtAmount?: number      // Original price for discounts
  currency: string              // ISO 4217 code (USD, GBP, SAR)
  
  // Cart
  quantity: number              // Quantity in cart
  
  // Fulfillment
  shippable: boolean            // Requires physical delivery?
  requiresShipping: boolean     // Alias for shippable
  taxable: boolean              // Subject to tax?
  
  // Variants (optional)
  variantId?: string | null     // Specific variant ID
  
  // Custom data
  metadata?: Record<string, any>  // Additional item data
}
```

### Why PayableItem?

The PayableItem interface enables:
- **Unified checkout**: One checkout flow for all item types
- **Mixed carts**: Combine products, services, courses in one order
- **Consistent pricing**: Same multi-currency logic everywhere
- **Type safety**: TypeScript support throughout
- **Extensibility**: Add new sellable types without modifying core

---

## Creating a Sellable Collection

### Step 1: Add Pricing Fields

Use `payableFields()` to add multi-currency pricing to your collection:

```typescript
// src/collections/Courses.ts
import type { CollectionConfig } from 'payload'
import { payableFields } from '@bunyaan/asaas/fields'

export const Courses: CollectionConfig = {
  slug: 'courses',
  labels: {
    singular: 'Course',
    plural: 'Courses',
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'storePrice', 'level', 'status'],
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
      localized: true,
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
    },
    {
      name: 'description',
      type: 'richText',
      localized: true,
    },
    {
      name: 'level',
      type: 'select',
      options: [
        { label: 'Beginner', value: 'beginner' },
        { label: 'Intermediate', value: 'intermediate' },
        { label: 'Advanced', value: 'advanced' },
      ],
    },
    {
      name: 'duration',
      type: 'text',
      admin: { description: 'e.g., "8 hours", "12 weeks"' },
    },
    {
      name: 'maxSeats',
      type: 'number',
      min: 0,
      admin: { description: 'Leave empty for unlimited' },
    },
    {
      name: 'image',
      type: 'upload',
      relationTo: 'page-media',
    },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'draft',
      options: [
        { label: 'Draft', value: 'draft' },
        { label: 'Published', value: 'published' },
        { label: 'Archived', value: 'archived' },
      ],
    },
    
    // Add all pricing fields
    ...payableFields({
      defaultRequiresShipping: false,  // Digital product
      defaultTaxable: true,
      hasCompareAtPrice: true,         // Enable sale prices
    }),
  ],
}
```

### What `payableFields()` Generates

The `payableFields()` function adds:

| Field | Type | Purpose |
|-------|------|---------|
| `storePrice` | Virtual | Admin list column showing formatted price |
| `shippable` | Checkbox | Whether physical shipping required |
| `requiresShipping` | Checkbox | Alias for shippable |
| `taxable` | Checkbox | Whether subject to tax |
| `priceInUSD` | Number | Price in US cents |
| `priceInUSDEnabled` | Checkbox | Enable USD pricing |
| `compareAtPriceInUSD` | Number | Compare-at price for discounts |
| `priceInGBP` | Number | Price in British pence |
| `priceInGBPEnabled` | Checkbox | Enable GBP pricing |
| `compareAtPriceInGBP` | Number | Compare-at price |
| ... | ... | (All 31 supported currencies) |

### `payableFields()` Options

```typescript
payableFields({
  // Default shippable state (physical vs digital)
  defaultRequiresShipping: false,
  
  // Default taxable state
  defaultTaxable: true,
  
  // Include compare-at price fields for discounts
  hasCompareAtPrice: true,
  
  // Custom label for the pricing group
  label: 'Course Pricing',
  
  // Admin panel position
  position: 'sidebar', // or 'main'
})
```

### Step 2: Register the Collection

Add your collection to Payload config:

```typescript
// src/payload.config.ts
import { buildConfig } from 'payload'
import { asaasPlugin } from '@bunyaan/asaas'
import { Courses } from './collections/Courses'

export default buildConfig({
  collections: [
    Courses,
    // ... other collections
  ],
  plugins: [
    asaasPlugin({
      // Register as a payable collection
      payable: {
        collections: {
          courses: {
            // Adapter to convert document to PayableItem
            toPayableItem: (doc, options) => ({
              id: doc.id,
              collection: 'courses',
              type: 'course',
              title: doc.title,
              subtitle: doc.level ? `${doc.level} level` : undefined,
              imageUrl: doc.image?.url || null,
              unitAmount: options.price.amountSmallest,
              compareAtAmount: options.price.compareAtAmountSmallest,
              currency: options.price.currency,
              quantity: 1,
              shippable: false,
              requiresShipping: false,
              taxable: doc.taxable ?? true,
              metadata: {
                duration: doc.duration,
                maxSeats: doc.maxSeats,
              },
            }),
          },
        },
      },
    }),
  ],
})
```

### Step 3: Add Pricing Hook (Optional)

For automatic price resolution on queries, add the `populatePricing` hook:

```typescript
import { populatePricing } from '@bunyaan/asaas/server'

export const Courses: CollectionConfig = {
  slug: 'courses',
  hooks: {
    afterRead: [populatePricing],
  },
  fields: [
    // Add a virtual field to store resolved pricing
    {
      name: 'pricing',
      type: 'json',
      admin: { hidden: true, readOnly: true },
    },
    // ... other fields
  ],
}
```

Now every query automatically includes resolved pricing:

```typescript
const courses = await payload.find({ collection: 'courses' })

console.log(courses.docs[0].pricing)
// {
//   price: 99.99,
//   priceSmallest: 9999,
//   currency: 'USD',
//   formatted: '$99.99',
//   hasDiscount: true,
//   compareAtPrice: 149.99,
//   discountPercent: 33,
// }
```

---

## Adding Items to Cart

### Using the Cart Hook

```tsx
'use client'
import { useCart } from '@bunyaan/asaas/providers'
import { courseToPayableItem } from '@/lib/payable-adapters'

function CourseCard({ course }) {
  const { addItem, openCart } = useCart()
  
  const handleEnroll = () => {
    // Convert course to PayableItem
    const item = courseToPayableItem(course)
    
    // Add to cart
    addItem(item)
    
    // Optionally open cart drawer
    openCart()
  }
  
  return (
    <div className="course-card">
      <h3>{course.title}</h3>
      <p>{course.pricing?.formatted}</p>
      <button onClick={handleEnroll}>
        Enroll Now
      </button>
    </div>
  )
}
```

### Creating a Payable Adapter

Create a reusable adapter function:

```typescript
// src/lib/payable-adapters.ts
import type { PayableItem } from '@bunyaan/asaas/types'
import type { Course } from '@/payload-types'

export function courseToPayableItem(
  course: Course,
  quantity: number = 1
): PayableItem {
  return {
    id: course.id,
    collection: 'courses',
    type: 'course',
    title: course.title,
    subtitle: course.level ? `${course.level} level` : undefined,
    imageUrl: course.image?.url || null,
    unitAmount: course.pricing?.priceSmallest || 0,
    compareAtAmount: course.pricing?.compareAtPriceSmallest,
    currency: course.pricing?.currency || 'USD',
    quantity,
    shippable: false,
    requiresShipping: false,
    taxable: course.taxable ?? true,
    metadata: {
      slug: course.slug,
      duration: course.duration,
    },
  }
}
```

### Using Built-in Adapters

Asaas provides adapters for built-in collections:

```typescript
import {
  productToPayableItem,
  serviceToPayableItem,
  docToPayableItem,
} from '@bunyaan/asaas/ecommerce'

// Convert a product
const productItem = productToPayableItem(product, { quantity: 2 })

// Convert a service
const serviceItem = serviceToPayableItem(service)

// Generic adapter (auto-detects collection)
const item = docToPayableItem(doc, 'products')
```

---

## Cart Context API

The cart provides full state management:

```tsx
'use client'
import { useCart } from '@bunyaan/asaas/providers'

function CartManager() {
  const {
    // State
    items,              // PayableItem[]
    itemCount,          // Total items
    subtotal,           // Cart subtotal (smallest units)
    isOpen,             // Drawer state
    
    // Actions
    addItem,            // Add PayableItem
    removeItem,         // Remove by ID
    updateQuantity,     // Change quantity
    clearCart,          // Empty cart
    
    // Drawer
    openCart,           // Open drawer
    closeCart,          // Close drawer
    toggleCart,         // Toggle drawer
    
    // Utilities
    getItem,            // Get item by ID
    hasItem,            // Check if item exists
    getItemQuantity,    // Get quantity for item
  } = useCart()
  
  return (
    <div>
      <p>Items: {itemCount}</p>
      <p>Subtotal: {formatPrice(subtotal)}</p>
      
      {items.map(item => (
        <div key={item.id}>
          <span>{item.title}</span>
          <span>Qty: {item.quantity}</span>
          <button onClick={() => removeItem(item.id)}>
            Remove
          </button>
        </div>
      ))}
    </div>
  )
}
```

### Cart Persistence

The cart automatically persists to:
- **LocalStorage**: For anonymous users
- **Database**: For logged-in users (synced across devices)

```typescript
// Cart syncs automatically on login
// No manual action needed
```

---

## Checkout Integration

Custom items flow through the standard Asaas checkout.

### Checkout Flow

```
Cart
  ↓
Contact Information
  ↓
Shipping Address (if any items are shippable)
  ↓
Delivery Method (if any items are shippable)
  ↓
Payment
  ↓
Confirmation
```

### Mixed Cart Handling

Asaas automatically handles carts with different item types:

| Cart Contents | Checkout Behavior |
|---------------|-------------------|
| **All digital/services** | Skip shipping steps |
| **All physical** | Full shipping flow |
| **Mixed** | Shipping for physical only |

```tsx
// Example: Course (digital) + Book (physical)
const cart = [
  { type: 'course', shippable: false, ... },
  { type: 'product', shippable: true, ... },
]

// Checkout shows:
// 1. Contact info
// 2. Shipping address (for book only)
// 3. Delivery method (for book only)
// 4. Payment
// 5. Confirmation with fulfillment badges
```

### Order Fulfillment

After checkout, orders contain item type information for fulfillment:

```typescript
// In order processing
order.items.forEach(item => {
  switch (item.type) {
    case 'product':
      // Physical fulfillment
      createShipment(item)
      break
    case 'course':
      // Digital fulfillment
      grantCourseAccess(item)
      break
    case 'service':
      // Service fulfillment
      confirmBooking(item)
      break
  }
})
```

### Fulfillment Webhooks

Register webhooks for custom fulfillment:

```typescript
asaasPlugin({
  ecommerce: {
    fulfillment: {
      webhooks: {
        // Called when order is paid
        onOrderPaid: async ({ order, payload }) => {
          for (const item of order.items) {
            if (item.collection === 'courses') {
              await createEnrollment({
                courseId: item.id,
                userId: order.customer,
                orderId: order.id,
              })
            }
          }
        },
      },
    },
  },
})
```

---

## Price Display Components

### The Price Component

```tsx
import { Price } from '@bunyaan/asaas/ui'

// Automatic price resolution and formatting
<Price doc={course} />

// With compare-at price
<Price doc={course} showCompareAt />

// Custom size
<Price doc={course} size="lg" />
```

### Manual Price Formatting

```tsx
import { formatPrice } from '@bunyaan/asaas/utils'
import { useLocale } from '@bunyaan/asaas/providers'

function CustomPrice({ amount }) {
  const { currency } = useLocale()
  
  return <span>{formatPrice(amount, currency)}</span>
}
```

### Server-Side Price Resolution

```typescript
import { getItemPrice } from '@bunyaan/asaas/server'

// In Server Component or API route
const pricing = await getItemPrice(course)

console.log(pricing.formatted)     // "$99.99"
console.log(pricing.price)         // 99.99
console.log(pricing.priceSmallest) // 9999
console.log(pricing.currency)      // "USD"
console.log(pricing.hasDiscount)   // true
console.log(pricing.discountPercent) // 33
```

---

## Complete Example: Sellable Courses

### Collection Definition

```typescript
// src/collections/Courses.ts
import type { CollectionConfig } from 'payload'
import { payableFields, categoryField, seoTab } from '@bunyaan/asaas/fields'
import { populatePricing } from '@bunyaan/asaas/server'

export const Courses: CollectionConfig = {
  slug: 'courses',
  labels: {
    singular: { en: 'Course', ar: 'دورة' },
    plural: { en: 'Courses', ar: 'الدورات' },
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'storePrice', 'level', 'status'],
    group: 'Learning',
  },
  hooks: {
    afterRead: [populatePricing],
  },
  access: {
    read: () => true,
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Content',
          fields: [
            { name: 'title', type: 'text', required: true, localized: true },
            { name: 'slug', type: 'text', required: true, unique: true },
            { name: 'description', type: 'richText', localized: true },
            { name: 'instructor', type: 'text' },
            {
              name: 'level',
              type: 'select',
              options: ['beginner', 'intermediate', 'advanced'],
            },
            { name: 'duration', type: 'text' },
            { name: 'image', type: 'upload', relationTo: 'page-media' },
            categoryField({ rootSlug: 'courses' }),
          ],
        },
        {
          label: 'Pricing',
          fields: [
            ...payableFields({
              defaultRequiresShipping: false,
              defaultTaxable: true,
              hasCompareAtPrice: true,
            }),
          ],
        },
        {
          label: 'Settings',
          fields: [
            { name: 'maxSeats', type: 'number', min: 0 },
            {
              name: 'status',
              type: 'select',
              defaultValue: 'draft',
              options: ['draft', 'published', 'archived'],
            },
          ],
        },
        seoTab(),
      ],
    },
    // Virtual pricing field
    { name: 'pricing', type: 'json', admin: { hidden: true } },
  ],
}
```

### Payable Adapter

```typescript
// src/lib/course-payable.ts
import type { PayableItem } from '@bunyaan/asaas/types'
import type { Course } from '@/payload-types'

export function courseToPayableItem(course: Course): PayableItem {
  if (!course.pricing) {
    throw new Error(`Course ${course.id} has no pricing data`)
  }
  
  return {
    id: course.id,
    collection: 'courses',
    type: 'course',
    title: course.title,
    subtitle: course.instructor ? `by ${course.instructor}` : undefined,
    imageUrl: typeof course.image === 'object' ? course.image.url : null,
    unitAmount: course.pricing.priceSmallest,
    compareAtAmount: course.pricing.compareAtPriceSmallest,
    currency: course.pricing.currency,
    quantity: 1,
    shippable: false,
    requiresShipping: false,
    taxable: course.taxable ?? true,
    metadata: {
      slug: course.slug,
      level: course.level,
      duration: course.duration,
    },
  }
}
```

### Course Card Component

```tsx
// src/components/CourseCard.tsx
'use client'
import { useCart } from '@bunyaan/asaas/providers'
import { Price } from '@bunyaan/asaas/ui'
import { courseToPayableItem } from '@/lib/course-payable'
import type { Course } from '@/payload-types'

interface CourseCardProps {
  course: Course
}

export function CourseCard({ course }: CourseCardProps) {
  const { addItem, openCart, hasItem } = useCart()
  
  const isInCart = hasItem(course.id)
  
  const handleEnroll = () => {
    if (isInCart) {
      openCart()
      return
    }
    
    const item = courseToPayableItem(course)
    addItem(item)
    openCart()
  }
  
  return (
    <div className="rounded-lg border bg-card p-6">
      {course.image && (
        <img
          src={course.image.url}
          alt={course.title}
          className="mb-4 aspect-video w-full rounded-md object-cover"
        />
      )}
      
      <div className="mb-2 flex items-center gap-2">
        {course.level && (
          <span className="rounded bg-primary/10 px-2 py-1 text-xs text-primary">
            {course.level}
          </span>
        )}
        {course.duration && (
          <span className="text-xs text-muted-foreground">
            {course.duration}
          </span>
        )}
      </div>
      
      <h3 className="mb-2 text-lg font-semibold">{course.title}</h3>
      
      {course.instructor && (
        <p className="mb-4 text-sm text-muted-foreground">
          by {course.instructor}
        </p>
      )}
      
      <div className="flex items-center justify-between">
        <Price doc={course} showCompareAt />
        
        <button
          onClick={handleEnroll}
          className="rounded-md bg-primary px-4 py-2 text-primary-foreground"
        >
          {isInCart ? 'View Cart' : 'Enroll Now'}
        </button>
      </div>
    </div>
  )
}
```

### Courses Page

```tsx
// src/app/(frontend)/courses/page.tsx
import { getPayload } from 'payload'
import config from '@payload-config'
import { CourseCard } from '@/components/CourseCard'

export default async function CoursesPage() {
  const payload = await getPayload({ config })
  
  const courses = await payload.find({
    collection: 'courses',
    where: {
      status: { equals: 'published' },
    },
    sort: '-createdAt',
  })
  
  return (
    <div className="container py-12">
      <h1 className="mb-8 text-3xl font-bold">Our Courses</h1>
      
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {courses.docs.map(course => (
          <CourseCard key={course.id} course={course} />
        ))}
      </div>
    </div>
  )
}
```

### Enrollment Fulfillment

```typescript
// src/collections/CourseEnrollments.ts
import type { CollectionConfig } from 'payload'

export const CourseEnrollments: CollectionConfig = {
  slug: 'course-enrollments',
  admin: {
    useAsTitle: 'id',
    group: 'Learning',
  },
  fields: [
    {
      name: 'course',
      type: 'relationship',
      relationTo: 'courses',
      required: true,
    },
    {
      name: 'user',
      type: 'relationship',
      relationTo: 'users',
      required: true,
    },
    {
      name: 'order',
      type: 'relationship',
      relationTo: 'orders',
      required: true,
    },
    {
      name: 'enrolledAt',
      type: 'date',
      defaultValue: () => new Date().toISOString(),
    },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'active',
      options: ['active', 'completed', 'expired'],
    },
  ],
}
```

```typescript
// In asaasPlugin config
asaasPlugin({
  ecommerce: {
    fulfillment: {
      webhooks: {
        onOrderPaid: async ({ order, payload }) => {
          for (const item of order.items) {
            if (item.collection === 'courses') {
              await payload.create({
                collection: 'course-enrollments',
                data: {
                  course: item.id,
                  user: order.customer,
                  order: order.id,
                },
              })
            }
          }
        },
      },
    },
  },
})
```

---

## Best Practices

1. **Use payableFields()**: Don't manually create pricing fields
2. **Register adapters**: Use the payable registry for type safety
3. **Add populatePricing hook**: For automatic price resolution
4. **Handle mixed carts**: Test combinations of item types
5. **Implement fulfillment**: Create webhooks for custom item types
6. **Test all currencies**: Verify pricing in all supported currencies

## Related

- [Multi-Currency System](./multi-currency.md) — Currency conversion modes
- [E-commerce Guide](./ecommerce.md) — Full checkout documentation
- [Payments Guide](./payments.md) — Payment gateway configuration
- [All Fields Reference](../api/all-fields.md) — payableFields() API

---

[← Back to Feature Guides](../README.md#-feature-guides)
