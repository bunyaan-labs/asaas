← [Back to Documentation](../README.md)

---

# Code Conventions

Standards and patterns for contributing to the Asaas codebase.

## TypeScript

### Strict Mode

The monorepo uses `strict: true`. Always:
- Avoid `any` — use `unknown` and type guards
- Define explicit interfaces for component props
- Type all function parameters and returns

### Naming Conventions

| Item | Convention | Example |
|------|------------|---------|
| Files | kebab-case | `cart-drawer.tsx` |
| Components | PascalCase | `CartDrawer` |
| Hooks | camelCase with `use` prefix | `useCart` |
| Services | camelCase with `.service.ts` suffix | `cart.service.ts` |
| Actions | camelCase with `.action.ts` suffix | `addToCart.action.ts` |
| Types/Interfaces | PascalCase | `CartItem` |
| Constants | SCREAMING_SNAKE_CASE | `MAX_CART_ITEMS` |

### File Organization

```typescript
// 1. 'use server' or 'use client' directive (if needed)
'use client'

// 2. External imports
import { useState } from 'react'
import type { Product } from 'payload'

// 3. Internal imports (absolute paths)
import { useCart } from '@bunyaan/asaas'

// 4. Relative imports
import { formatPrice } from './utils'

// 5. Types (if not in separate file)
interface CartDrawerProps {
  isOpen: boolean
  onClose: () => void
}

// 6. Component/function definition
export function CartDrawer({ isOpen, onClose }: CartDrawerProps) {
  // ...
}
```

## Server vs. Client Code

### Server Actions (`*.action.ts`)

Server actions are HTTP POST endpoints callable from client components.

```typescript
// cart/addToCart.action.ts
'use server'  // MUST be first line

import { z } from 'zod'
import { getServerSession } from '@/auth'
import { addToCartService } from './cart.service'

const addToCartSchema = z.object({
  productId: z.string(),
  quantity: z.number().min(1).max(100),
  variantId: z.string().optional(),
})

export async function addToCartAction(input: unknown) {
  // 1. Validate input
  const parsed = addToCartSchema.safeParse(input)
  if (!parsed.success) {
    return { error: 'Invalid input' }
  }

  // 2. Check authentication (if needed)
  const session = await getServerSession()
  if (!session) {
    return { error: 'Unauthorized' }
  }

  // 3. Delegate to service
  return addToCartService(parsed.data, session.user.id)
}
```

### Server-Only Services (`*.service.ts`)

Services contain business logic and direct database access.

```typescript
// cart/cart.service.ts
import 'server-only'  // MUST be at top - NEVER 'use server'

import { getPayload } from 'payload'
import configPromise from '@payload-config'

export async function addToCartService(
  data: { productId: string; quantity: number; variantId?: string },
  userId: string
) {
  const payload = await getPayload({ config: configPromise })

  // Business logic and database operations
  const cart = await payload.find({
    collection: 'carts',
    where: { user: { equals: userId } },
    limit: 1,
  })

  // ... rest of implementation
}
```

**Key distinction:**
- `'use server'` = Creates HTTP endpoint, callable from client
- `import 'server-only'` = Build fails if accidentally imported in client bundle

### Client Components (`'use client'`)

```typescript
// cart/CartDrawer.client.tsx
'use client'

import { useState } from 'react'
import { addToCartAction } from './addToCart.action'

export function CartDrawer() {
  const [isLoading, setIsLoading] = useState(false)

  async function handleAddToCart(productId: string) {
    setIsLoading(true)
    const result = await addToCartAction({ productId, quantity: 1 })
    setIsLoading(false)

    if (result.error) {
      // Handle error
    }
  }

  return (
    // JSX
  )
}
```

## Payload CMS Patterns

### Collection Definition

```typescript
// collections/Products.ts
import type { CollectionConfig } from 'payload'

export const Products: CollectionConfig = {
  slug: 'products',
  admin: {
    useAsTitle: 'title',
    group: 'Ecommerce',
    defaultColumns: ['title', 'price', 'status'],
  },
  access: {
    read: () => true,
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
    },
    // ... more fields
  ],
  hooks: {
    beforeChange: [validateProduct],
    afterChange: [reindexSearch],
  },
}
```

### Admin Component Paths

When referencing admin components, use the full package path:

```typescript
{
  name: 'category',
  type: 'relationship',
  relationTo: 'categories',
  admin: {
    components: {
      Field: '@bunyaan/payload-categorization/admin/CategorySelectField#CategorySelectField',
    },
  },
}
```

After changing admin component paths, run:

```bash
pnpm --filter @asaas/asaas-demo generate:importmap
```

## React Patterns

### Component Structure

```typescript
'use client'

import { useState, useCallback } from 'react'
import type { Product } from 'payload'

// Props interface
interface ProductCardProps {
  product: Product
  showVariants?: boolean
  onAddToCart?: (product: Product) => void
}

// Component
export function ProductCard({
  product,
  showVariants = false,
  onAddToCart,
}: ProductCardProps) {
  // State
  const [isHovered, setIsHovered] = useState(false)

  // Callbacks
  const handleAddToCart = useCallback(() => {
    onAddToCart?.(product)
  }, [onAddToCart, product])

  // Render
  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <h3>{product.title}</h3>
      {showVariants && <VariantSelector product={product} />}
      <button onClick={handleAddToCart}>Add to Cart</button>
    </div>
  )
}
```

### Custom Hooks

```typescript
// hooks/useCart.ts
'use client'

import { useState, useCallback, useContext } from 'react'
import { CartContext } from '../providers/CartProvider'

export function useCart() {
  const context = useContext(CartContext)
  
  if (!context) {
    throw new Error('useCart must be used within CartProvider')
  }
  
  return context
}
```

## Export Architecture

### Where to Export

All public exports go in `plugins/asaas/src/export/`:

```
src/export/
├── index.ts           # Main entry (@bunyaan/asaas)
├── core.ts            # Core utilities
├── ui.ts              # UI components
├── theme.ts           # Theming
├── fields.ts          # Custom fields
├── pagination.ts      # Pagination utilities
└── ...
```

### How to Export

```typescript
// 1. Implement in subsystem folder
// plugins/asaas/src/ecommerce/utils/formatPrice.ts
export function formatPrice(cents: number, currency: string): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
  }).format(cents / 100)
}

// 2. Export from domain barrel in src/export/
// plugins/asaas/src/export/ecommerce.ts
export { formatPrice } from '../ecommerce/utils/formatPrice'

// 3. Optionally re-export from main index
// plugins/asaas/src/export/index.ts
export { formatPrice } from './ecommerce'
```

### Export Rules

1. **Never create top-level folders just for exports** — all barrels go in `src/export/`
2. **Use named exports** — no default exports except the main plugin factory
3. **Avoid circular dependencies** — import from original files, not through other barrels
4. **Verify exports** — `pnpm --filter @bunyaan/asaas typecheck`

## Styling

### Tailwind CSS

Use Tailwind utility classes. For complex components, group related classes:

```tsx
<button
  className={cn(
    // Base styles
    'inline-flex items-center justify-center rounded-md font-medium',
    // Size variants
    'px-4 py-2 text-sm',
    // Colors
    'bg-primary-600 text-white hover:bg-primary-700',
    // States
    'disabled:opacity-50 disabled:cursor-not-allowed',
    // Custom class
    className
  )}
>
  {children}
</button>
```

### CSS Variables

Theme colors use CSS variables:

```css
:root {
  --color-primary: 59 130 246;  /* RGB values */
  --color-secondary: 100 116 139;
}

.dark {
  --color-primary: 96 165 250;
}
```

```tsx
<div className="bg-primary-500 text-primary-50">
  Primary colored element
</div>
```

## Testing

### Unit Tests

```typescript
// cart.service.test.ts
import { describe, it, expect, vi } from 'vitest'
import { addToCartService } from './cart.service'

describe('addToCartService', () => {
  it('adds item to empty cart', async () => {
    // Setup
    vi.mock('payload', () => ({
      getPayload: vi.fn().mockResolvedValue(mockPayload),
    }))

    // Execute
    const result = await addToCartService(
      { productId: '123', quantity: 1 },
      'user-456'
    )

    // Assert
    expect(result.success).toBe(true)
    expect(result.cart.items).toHaveLength(1)
  })
})
```

### Integration Tests

```typescript
// products.int.test.ts
import { describe, it, expect, beforeAll } from 'vitest'
import { getPayload } from 'payload'

describe('Products collection', () => {
  let payload: Payload

  beforeAll(async () => {
    payload = await getPayload({ config: configPromise })
  })

  it('creates product with variants', async () => {
    const product = await payload.create({
      collection: 'products',
      data: {
        title: 'Test Product',
        price: 1999,
      },
    })

    expect(product.id).toBeDefined()
    expect(product.title).toBe('Test Product')
  })
})
```

## Git Conventions

### Commits

Use conventional commits:

```
feat(ecommerce): add variant price display
fix(auth): resolve session expiry issue
docs(readme): update installation steps
refactor(cart): extract shared components
chore(deps): bump payload to 3.1.0
```

### Branches

```
feature/add-wishlist
fix/cart-quantity-bug
docs/api-reference
refactor/checkout-flow
```

### Pull Requests

- Keep PRs focused on a single concern
- Include tests for new features
- Update documentation if behavior changes
- Request review from relevant team members

---

← [Back to Documentation](../README.md)
