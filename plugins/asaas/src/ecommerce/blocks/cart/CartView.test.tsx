import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const cartState = {
  items: [
    {
      id: 'prod-1',
      productId: 'prod-1',
      slug: 'wireless-headphones',
      title: 'Wireless Headphones',
      price: 5000,
      currency: 'USD',
      quantity: 2,
      isAvailable: true,
    },
    {
      id: 'prod-2',
      productId: 'prod-2',
      slug: 'usb-c-cable',
      title: 'USB-C Cable',
      price: 1500,
      currency: 'USD',
      quantity: 1,
      isAvailable: true,
    },
  ],
  totalCount: 3,
  subtotal: 11500,
  totalSavings: 0,
  currency: 'USD',
  isLoaded: true,
  isDrawerOpen: true,
  hasPriceAlerts: false,
  setIsDrawerOpen: vi.fn(),
  updateQuantity: vi.fn(),
  removeItem: vi.fn(),
  clearCart: vi.fn(),
  refreshCart: vi.fn().mockResolvedValue(undefined),
  dismissPriceAlert: vi.fn(),
  clearAllPriceAlerts: vi.fn(),
}

const dialogRenderCalls: Array<{
  open: boolean
  onOpenChange: (open: boolean) => void
  itemCount: number
  onConfirm: () => void
}> = []

let lastSheetOnOpenChange: ((open: boolean) => void) | undefined

// Lightweight deterministic hook harness for verifying component click -> state transitions in Node
const hookHarness = {
  active: false,
  index: 0,
  slots: [] as any[],
}

vi.mock('react', async () => {
  const actual = await vi.importActual<typeof import('react')>('react')
  return {
    ...actual,
    useEffect: (fn: any, deps?: any) => {
      if (hookHarness.active) return undefined
      return actual.useEffect(fn, deps)
    },
    useState: (initial: any) => {
      if (!hookHarness.active) {
        return actual.useState(initial)
      }
      const idx = hookHarness.index++
      if (!(idx in hookHarness.slots)) {
        hookHarness.slots[idx] = typeof initial === 'function' ? initial() : initial
      }
      const setState = (next: any) => {
        hookHarness.slots[idx] = typeof next === 'function' ? next(hookHarness.slots[idx]) : next
      }
      return [hookHarness.slots[idx], setState]
    },
  }
})

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
}))

vi.mock('@/essentials/providers/AppSettings.provider', () => ({
  useAppSettings: () => ({
    settings: { enableEcommerce: true },
  }),
}))

vi.mock('@/essentials/providers/Locale.provider', () => ({
  useLocale: () => ({
    dir: 'ltr',
    locale: 'en',
    t: (key: string, fallback?: string) => fallback ?? key,
  }),
}))

vi.mock('@/theme/providers/Theme.provider', () => ({
  useTheme: () => ({
    buttons: { primary: { backgroundColor: '#111111', color: '#ffffff' } },
    palette: { primary: '#111111' },
  }),
}))

vi.mock('@/core/hooks/usePageUrls', () => ({
  usePageUrl: (name: string) => `/${name}`,
  usePageUrls: () => ({ cart: '/cart', checkout: '/checkout' }),
}))

vi.mock('@/ecommerce/providers/Cart.provider', () => ({
  useCart: () => cartState,
  buildCartCheckoutPayload: () => ({ checkoutItems: [], checkoutData: {} }),
  analyzeCartComposition: () => ({
    isMixedCart: false,
    hasSubscriptions: false,
    hasRegularItems: true,
    hasConflictingIntervals: false,
  }),
}))

vi.mock('@/ecommerce/providers/Checkout.provider', () => ({
  useCheckout: () => ({
    startCheckout: vi.fn(),
    addToCart: vi.fn(),
    clearCart: vi.fn(),
  }),
}))

vi.mock('@/ecommerce/components/cart/ClearCartConfirmDialog', () => ({
  ClearCartConfirmDialog: (props: any) => {
    dialogRenderCalls.push(props)
    return (
      <div
        data-testid="mock-clear-cart-confirm-dialog"
        data-open={String(props.open)}
        data-item-count={String(props.itemCount)}
      />
    )
  },
}))

vi.mock('@/ui', () => {
  const passthrough = ({ children }: any) => <div>{children}</div>
  return {
    MediaRenderer: ({ src, collection }: any) => (
      <img
        src={typeof src === 'object' ? src?.url || src?.thumbnailURL || '' : src || ''}
        data-collection={collection || ''}
        alt=""
      />
    ),
    AsaasButton: ({ label, onClick, href, 'data-testid': testId }: any) =>
      href ? (
        <a href={href} data-testid={testId}>
          {label}
        </a>
      ) : (
        <button type="button" data-testid={testId} onClick={onClick}>
          {label}
        </button>
      ),
    Breadcrumb: passthrough,
    BreadcrumbItem: passthrough,
    BreadcrumbLink: passthrough,
    BreadcrumbList: passthrough,
    BreadcrumbPage: passthrough,
    BreadcrumbSeparator: () => <span>/</span>,
    Sheet: ({ open, onOpenChange, children }: any) => {
      lastSheetOnOpenChange = onOpenChange
      return open ? <div>{children}</div> : null
    },
    SheetContent: ({ children }: any) => <div>{children}</div>,
    SheetHeader: passthrough,
    SheetTitle: ({ children }: any) => <h2>{children}</h2>,
    SheetFooter: passthrough,
  }
})

import { CartView } from './CartView'
import { FloatingCartDrawer } from '@/ecommerce/components/cart/FloatingCartDrawer'

function findElementByTestId(node: unknown, targetTestId: string): React.ReactElement<any> | null {
  if (!node || typeof node !== 'object') return null
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findElementByTestId(child, targetTestId)
      if (found) return found
    }
    return null
  }
  if (!React.isValidElement(node)) return null
  const props = node.props as Record<string, any>
  if (props?.['data-testid'] === targetTestId) {
    return node
  }
  if (typeof node.type === 'function') {
    return findElementByTestId((node.type as any)(props), targetTestId)
  }
  return findElementByTestId(props?.children, targetTestId)
}

function captureDialogPropsFromTree(tree: unknown) {
  dialogRenderCalls.length = 0
  const dialogNode = findElementByTestId(tree, 'mock-clear-cart-confirm-dialog')
  expect(dialogNode).not.toBeNull()
  expect(dialogRenderCalls.length).toBeGreaterThan(0)
  return dialogRenderCalls[dialogRenderCalls.length - 1]
}

describe('Cart clear confirmation safeguard', () => {
  beforeEach(() => {
    cartState.totalCount = 3
    cartState.isLoaded = true
    cartState.isDrawerOpen = true
    cartState.clearCart.mockReset()
    cartState.setIsDrawerOpen.mockReset()
    dialogRenderCalls.length = 0
    lastSheetOnOpenChange = undefined
    hookHarness.active = false
    hookHarness.index = 0
    hookHarness.slots = []
  })

  it('renders closed confirmation dialog by default on CartView and FloatingCartDrawer', () => {
    const cartHtml = renderToStaticMarkup(<CartView />)
    expect(cartHtml).toContain('data-testid="clear-cart-button"')
    expect(cartHtml).toContain('data-testid="mock-clear-cart-confirm-dialog"')
    expect(cartHtml).toContain('data-open="false"')
    expect(cartHtml).toContain('data-item-count="3"')

    dialogRenderCalls.length = 0

    const drawerHtml = renderToStaticMarkup(<FloatingCartDrawer />)
    expect(drawerHtml).toContain('data-testid="drawer-clear-cart-button"')
    expect(drawerHtml).toContain('data-testid="mock-clear-cart-confirm-dialog"')
    expect(drawerHtml).toContain('data-open="false"')
    expect(cartState.clearCart).not.toHaveBeenCalled()
  })

  it('opens confirmation dialog on CartView clear click without clearing cart, and only clears after confirmation', () => {
    hookHarness.active = true
    hookHarness.index = 0
    const initialTree = CartView({})
    const clearButton = findElementByTestId(initialTree, 'clear-cart-button')
    expect(clearButton).not.toBeNull()
    expect(clearButton!.props.type).toBe('button')

    // Click Clear Cart trigger -> should open dialog ONLY, not empty cart
    clearButton!.props.onClick()
    expect(cartState.clearCart).not.toHaveBeenCalled()
    expect(hookHarness.slots[0]).toBe(true)

    hookHarness.index = 0
    const openProps = captureDialogPropsFromTree(CartView({}))
    expect(openProps.open).toBe(true)
    expect(openProps.itemCount).toBe(3)

    // Cancel -> closes dialog without calling clearCart
    openProps.onOpenChange(false)
    expect(hookHarness.slots[0]).toBe(false)
    expect(cartState.clearCart).not.toHaveBeenCalled()

    // Click trigger again, then confirm -> invokes clearCart once
    hookHarness.index = 0
    findElementByTestId(CartView({}), 'clear-cart-button')!.props.onClick()
    expect(hookHarness.slots[0]).toBe(true)
    expect(cartState.clearCart).not.toHaveBeenCalled()

    hookHarness.index = 0
    const reopenProps = captureDialogPropsFromTree(CartView({}))
    reopenProps.onConfirm()
    expect(cartState.clearCart).toHaveBeenCalledTimes(1)
  })

  it('opens confirmation dialog on FloatingCartDrawer clear click without clearing cart, and resets if drawer closes', () => {
    hookHarness.active = true
    hookHarness.index = 0
    const initialTree = FloatingCartDrawer({})
    const drawerClearBtn = findElementByTestId(initialTree, 'drawer-clear-cart-button')
    expect(drawerClearBtn).not.toBeNull()
    expect(drawerClearBtn!.props.type).toBe('button')

    // Click Clear in drawer -> opens confirmation dialog without calling clearCart
    drawerClearBtn!.props.onClick()
    expect(cartState.clearCart).not.toHaveBeenCalled()
    expect(hookHarness.slots[0]).toBe(true)

    // Closing the drawer resets confirmation state without clearing cart
    hookHarness.index = 0
    captureDialogPropsFromTree(FloatingCartDrawer({}))
    lastSheetOnOpenChange?.(false)
    expect(cartState.setIsDrawerOpen).toHaveBeenCalledWith(false)
    expect(hookHarness.slots[0]).toBe(false)
    expect(cartState.clearCart).not.toHaveBeenCalled()

    // Re-click Clear in drawer, then confirm -> triggers clearCart
    hookHarness.index = 0
    findElementByTestId(FloatingCartDrawer({}), 'drawer-clear-cart-button')!.props.onClick()
    expect(hookHarness.slots[0]).toBe(true)

    hookHarness.index = 0
    const openProps = captureDialogPropsFromTree(FloatingCartDrawer({}))
    expect(openProps.open).toBe(true)
    openProps.onConfirm()
    expect(cartState.clearCart).toHaveBeenCalledTimes(1)
  })

  it('renders product-media thumbnails for valid objects and falls back cleanly for unpopulated IDs or placeholders', () => {
    hookHarness.active = false
    cartState.items = [
      {
        id: 'prod-valid',
        productId: 'prod-valid',
        slug: 'shirt',
        title: 'Classic Shirt',
        price: 5000,
        currency: 'USD',
        quantity: 1,
        isAvailable: true,
        thumbnail: { id: 'm1', url: '/api/product-media/file/shirt.jpg', alt: 'Shirt' },
      } as any,
      {
        id: 'prod-broken-id',
        productId: 'prod-broken-id',
        slug: 'shoes',
        title: 'Broken Shoes',
        price: 8000,
        currency: 'USD',
        quantity: 1,
        isAvailable: true,
        thumbnail: '67abc123def4560000111222',
      } as any,
    ]

    const cartHtml = renderToStaticMarkup(<CartView />)
    expect(cartHtml).toContain('/api/product-media/file/shirt.jpg')
    expect(cartHtml).toContain('data-collection="product-media"')
    expect(cartHtml).not.toContain('67abc123def4560000111222')
    expect(cartHtml).not.toContain('/default/no_image.jpg')

    const drawerHtml = renderToStaticMarkup(<FloatingCartDrawer />)
    expect(drawerHtml).toContain('/api/product-media/file/shirt.jpg')
    expect(drawerHtml).not.toContain('67abc123def4560000111222')
    expect(drawerHtml).not.toContain('/default/no_image.jpg')
  })
})
