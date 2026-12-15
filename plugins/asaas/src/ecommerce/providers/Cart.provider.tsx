'use client'

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { toast } from 'sonner'
import { useAppSettings } from '@/essentials/providers/AppSettings.provider'
import { useOptionalCurrency } from '@/essentials/providers/Currency.provider'
import { syncCartAction } from '@/ecommerce/actions/syncCart.action'
import { getMaxPurchasableQuantity } from '@/ecommerce/utils/inventory'
import { isCartItemShippable } from '@/ecommerce/utils/shippable'
import {
  getRenderableMediaIdentity,
  resolveRenderableMedia,
} from '@/ecommerce/utils/productGallery'

function normalizeCartThumbnail(raw: any): any {
  return resolveRenderableMedia(raw)
}

export interface PriceAlert {
  oldPrice: number
  newPrice: number
  difference: number
  updatedAt: number
}

export interface CartItem {
  /** Unique identifier: `${productId}_${variantId || 'default'}` */
  id: string
  productId: string
  /** Optional polymorphic collection slug (defaults to `'products'`) */
  collection?: string
  slug: string
  title: string
  variantId?: string | null
  variantTitle?: string | null
  /** Unit price in smallest currency unit (e.g. cents) */
  price: number
  /** Original compare-at unit price in smallest currency unit (cents) */
  compareAtPrice?: number | null
  currency: string
  quantity: number
  /** Whether physical shipping is required for this item */
  shippable?: boolean
  /** Whether physical shipping is required for this item */
  requiresShipping?: boolean
  /** Product shipping rule ('all' | 'custom' | 'digital' | 'excluded' | 'none') */
  shippingRule?: string | null
  /** Thumbnail image URL or media object */
  thumbnail?: any
  /** Max inventory limit */
  maxInventory?: number | null
  /** Whether this item is sold as a recurring subscription */
  isSubscription?: boolean
  /** Billing cadence for subscription ('day' | 'week' | 'month' | 'year') */
  subscriptionInterval?: 'day' | 'week' | 'month' | 'year'
  /** Optional alert when product price changed since user added it to cart */
  priceAlert?: PriceAlert | null
  /** Whether the item is available for purchase in the current currency */
  isAvailable?: boolean
}

export interface CartCompositionAnalysis<
  T extends { isSubscription?: boolean; subscriptionInterval?: string } = CartItem,
> {
  regularItems: T[]
  subscriptionItems: T[]
  hasRegularItems: boolean
  hasSubscriptions: boolean
  isMixedCart: boolean
  subscriptionInterval?: 'day' | 'week' | 'month' | 'year'
  hasConflictingIntervals: boolean
  subscriptionIntervals: Array<'day' | 'week' | 'month' | 'year'>
}

/**
 * Inspects cart items and identifies regular vs subscription composition and billing intervals.
 */
export function analyzeCartComposition<
  T extends { isSubscription?: boolean; subscriptionInterval?: string },
>(items: ReadonlyArray<T>): CartCompositionAnalysis<T> {
  const subscriptionItems = items.filter((item) => item.isSubscription === true)
  const regularItems = items.filter((item) => item.isSubscription !== true)

  const intervalsSet = new Set<'day' | 'week' | 'month' | 'year'>()
  for (const sub of subscriptionItems) {
    const raw = (sub.subscriptionInterval || 'month') as 'day' | 'week' | 'month' | 'year'
    intervalsSet.add(raw)
  }

  const subscriptionIntervals = Array.from(intervalsSet)
  const hasSubscriptions = subscriptionItems.length > 0
  const hasRegularItems = regularItems.length > 0

  return {
    regularItems,
    subscriptionItems,
    hasRegularItems,
    hasSubscriptions,
    isMixedCart: hasRegularItems && hasSubscriptions,
    subscriptionInterval: subscriptionIntervals[0],
    hasConflictingIntervals: subscriptionIntervals.length > 1,
    subscriptionIntervals,
  }
}

/**
 * Formats cart items into a human-readable order description label (showing product names and quantities)
 * and structured checkout items/session config for CartView, FloatingCartDrawer, and CheckoutCartSync.
 */
export function buildCartCheckoutPayload(items: CartItem[], currency: string) {
  const composition = analyzeCartComposition(items)
  const subItem = composition.subscriptionItems[0]
  const isSubscription = composition.hasSubscriptions
  const subscriptionInterval = isSubscription
    ? composition.subscriptionInterval || 'month'
    : undefined

  const formatItemSummary = (list: CartItem[]) =>
    list
      .map((item) => {
        const base = item.variantTitle ? `${item.title} (${item.variantTitle})` : item.title
        return item.quantity > 1 ? `${base} ×${item.quantity}` : base
      })
      .filter(Boolean)
      .join(', ')

  const formattedLabel = formatItemSummary(items)
  const subSummaryLabel = formatItemSummary(composition.subscriptionItems)

  const checkoutItems = items.map((item) => ({
    id: item.id,
    collection: item.collection || 'products',
    docId: item.productId || item.id,
    variantId: item.variantId ?? null,
    variantTitle: item.variantTitle ?? null,
    quantity: item.quantity,
    shippable: isCartItemShippable(item),
    requiresShipping: isCartItemShippable(item),
    ...(item.shippingRule !== undefined ? { shippingRule: item.shippingRule } : {}),
    isSubscription: Boolean(item.isSubscription),
    ...(item.isSubscription && item.subscriptionInterval
      ? { subscriptionInterval: item.subscriptionInterval }
      : {}),
    title: item.variantTitle
      ? `${item.title} (${item.variantTitle}) x${item.quantity}`
      : `${item.title} x${item.quantity}`,
    price: item.price * item.quantity,
    thumbnail: normalizeCartThumbnail(item.thumbnail) ?? null,
  }))

  return {
    checkoutItems,
    checkoutData: {
      currency: (currency || 'usd').toLowerCase(),
      taxes: [],
      label:
        isSubscription && !composition.hasRegularItems && subSummaryLabel
          ? subSummaryLabel
          : formattedLabel || (subItem ? subItem.title : `Order (${items.length} items)`),
      isSubscription,
      ...(isSubscription && subscriptionInterval ? { subscriptionInterval } : {}),
    },
  }
}

/**
 * Evaluates whether a synchronized server cart item is available for purchase.
 * Allows explicit free (`0`) pricing alongside positive prices while rejecting unavailable/negative items.
 */
export function isSyncedCartItemAvailable(
  fresh: { isAvailable?: boolean; price?: number | null } | null | undefined,
): boolean {
  if (!fresh) return false
  return fresh.isAvailable !== false && typeof fresh.price === 'number' && fresh.price >= 0
}

/**
 * Merges synchronized server fields onto an existing client CartItem while preserving
 * `-1`/`null`/`undefined` infinite inventory semantics.
 */
export function mergeSyncedCartItemFields(
  current: CartItem,
  fresh: {
    title?: string
    variantTitle?: string | null
    slug?: string
    price: number
    compareAtPrice?: number | null
    currency?: string
    maxInventory?: number | null
    thumbnail?: any
    shippable?: boolean
    requiresShipping?: boolean
    shippingRule?: string | null
    isSubscription?: boolean
    subscriptionInterval?: 'day' | 'week' | 'month' | 'year'
  },
  fallbackCurrency: string,
  newQty: number,
  priceAlert: PriceAlert | null,
  isAvailable: boolean,
): CartItem {
  const resolvedFreshIsSub =
    typeof fresh.isSubscription === 'boolean'
      ? fresh.isSubscription
      : Boolean(current.isSubscription)
  const resolvedFreshInterval = resolvedFreshIsSub
    ? fresh.subscriptionInterval || current.subscriptionInterval || 'month'
    : undefined

  return {
    ...current,
    title: fresh.title || current.title,
    variantTitle: fresh.variantTitle ?? current.variantTitle,
    slug: fresh.slug || current.slug,
    price: fresh.price,
    compareAtPrice: fresh.compareAtPrice,
    currency: fresh.currency || fallbackCurrency,
    maxInventory: getMaxPurchasableQuantity(fresh.maxInventory),
    thumbnail: normalizeCartThumbnail(fresh.thumbnail) ?? normalizeCartThumbnail(current.thumbnail) ?? null,
    shippable: fresh.shippable ?? current.shippable,
    requiresShipping: fresh.requiresShipping ?? current.requiresShipping ?? fresh.shippable,
    shippingRule: fresh.shippingRule !== undefined ? fresh.shippingRule : current.shippingRule,
    isSubscription: resolvedFreshIsSub,
    ...(resolvedFreshIsSub && resolvedFreshInterval
      ? { subscriptionInterval: resolvedFreshInterval }
      : { subscriptionInterval: undefined }),
    quantity: newQty,
    priceAlert,
    isAvailable,
  }
}

/**
 * Normalizes and merges an incoming item into an existing cart item list,
 * honoring `-1`/`null` infinite inventory and explicitly resetting stale finite limits.
 */
export function mergeAddedCartItem(
  existingItems: CartItem[],
  item: Omit<CartItem, 'quantity'> & { quantity?: number },
): CartItem[] {
  const normalizedMaxInventory = getMaxPurchasableQuantity(item.maxInventory)

  const normalizedItem: Omit<CartItem, 'quantity'> & { quantity?: number } = {
    ...item,
    thumbnail: normalizeCartThumbnail(item.thumbnail) ?? null,
    maxInventory: normalizedMaxInventory,
    isSubscription: Boolean(item.isSubscription),
    subscriptionInterval: item.isSubscription ? item.subscriptionInterval || 'month' : undefined,
  }

  const qtyToAdd = Math.max(1, normalizedItem.quantity ?? 1)
  const existingIndex = existingItems.findIndex((i) => i.id === normalizedItem.id)
  if (existingIndex > -1) {
    return existingItems.map((i, idx) => {
      if (idx !== existingIndex) return i
      const newQty = i.quantity + qtyToAdd
      const resolvedMaxInventory =
        'maxInventory' in item
          ? normalizedItem.maxInventory
          : getMaxPurchasableQuantity(i.maxInventory)
      const max =
        resolvedMaxInventory != null && resolvedMaxInventory >= 0 ? resolvedMaxInventory : Infinity
      return {
        ...i,
        thumbnail: normalizedItem.thumbnail ?? normalizeCartThumbnail(i.thumbnail) ?? null,
        maxInventory: resolvedMaxInventory,
        isSubscription: normalizedItem.isSubscription,
        subscriptionInterval: normalizedItem.subscriptionInterval,
        quantity: Math.min(newQty, max),
      }
    })
  }

  return [...existingItems, { ...normalizedItem, quantity: qtyToAdd }]
}

export interface ValidateCartResult {
  hasPriceChanges: boolean
  hasUnavailableItems: boolean
  hasInventoryAdjustments: boolean
  changedItems: Array<{
    id: string
    title: string
    oldPrice: number
    newPrice: number
    currency: string
  }>
  freshItems: CartItem[]
  newSubtotal: number
}

export interface CartContextType {
  items: CartItem[]
  totalCount: number
  subtotal: number
  totalSavings: number
  currency: string
  isLoaded: boolean
  isSyncing: boolean
  isDrawerOpen: boolean
  hasPriceAlerts: boolean
  setIsDrawerOpen: (open: boolean) => void
  openDrawer: () => void
  closeDrawer: () => void
  addItem: (item: Omit<CartItem, 'quantity'> & { quantity?: number }) => void
  removeItem: (id: string) => void
  updateQuantity: (id: string, quantity: number) => void
  clearCart: () => void
  refreshCart: () => Promise<void>
  dismissPriceAlert: (id: string) => void
  clearAllPriceAlerts: () => void
  validateCartBeforePayment: () => Promise<ValidateCartResult>
}

const CartContext = createContext<CartContextType | null>(null)

const CART_STORAGE_KEY = 'asaas_ecommerce_cart'
const SERVER_SNAPSHOT = '[]'

let listeners: Array<() => void> = []

function emitCartChange() {
  for (const listener of listeners) {
    listener()
  }
}

function cartStoreSubscribe(listener: () => void) {
  listeners = [...listeners, listener]
  const handleStorage = (e: StorageEvent) => {
    if (e.key === CART_STORAGE_KEY) {
      listener()
    }
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorage)
  }
  return () => {
    listeners = listeners.filter((l) => l !== listener)
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorage)
    }
  }
}

function getCartSnapshot(): string {
  try {
    if (typeof window === 'undefined') return SERVER_SNAPSHOT
    return localStorage.getItem(CART_STORAGE_KEY) || SERVER_SNAPSHOT
  } catch {
    return SERVER_SNAPSHOT
  }
}

function getCartServerSnapshot(): string {
  return SERVER_SNAPSHOT
}

function getClientLoadedSnapshot(): boolean {
  return true
}

function getServerLoadedSnapshot(): boolean {
  return false
}

function dummySubscribe() {
  return () => {}
}

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { settings } = useAppSettings()
  const currencyCtx = useOptionalCurrency()
  const activeCurrency = (currencyCtx?.currency || 'USD').toUpperCase()
  const isEcommerceEnabled = settings?.enableEcommerce !== false

  const [isDrawerOpenState, setIsDrawerOpenState] = useState(false)
  const closeDrawer = useCallback(() => setIsDrawerOpenState(false), [])

  const setIsDrawerOpen = useCallback(
    (open: boolean) => {
      if (!isEcommerceEnabled && open) return
      setIsDrawerOpenState(open)
    },
    [isEcommerceEnabled],
  )

  const isDrawerOpen = isEcommerceEnabled && isDrawerOpenState

  const rawCart = useSyncExternalStore(cartStoreSubscribe, getCartSnapshot, getCartServerSnapshot)

  const isLoaded = useSyncExternalStore(
    dummySubscribe,
    getClientLoadedSnapshot,
    getServerLoadedSnapshot,
  )

  const items = useMemo<CartItem[]>(() => {
    if (!isEcommerceEnabled) return []
    try {
      const parsed = JSON.parse(rawCart)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }, [rawCart, isEcommerceEnabled])

  const totalCount = useMemo(
    () => (isEcommerceEnabled ? items.reduce((sum, item) => sum + item.quantity, 0) : 0),
    [items, isEcommerceEnabled],
  )

  const subtotal = useMemo(
    () =>
      isEcommerceEnabled
        ? items
            .filter((item) => item.isAvailable !== false && item.price != null && item.price >= 0)
            .reduce((sum, item) => sum + item.price * item.quantity, 0)
        : 0,
    [items, isEcommerceEnabled],
  )

  const totalSavings = useMemo(() => {
    if (!isEcommerceEnabled) return 0
    return items
      .filter((item) => item.isAvailable !== false && item.price != null && item.price >= 0)
      .reduce((sum, item) => {
        if (item.compareAtPrice && item.compareAtPrice > item.price) {
          return sum + (item.compareAtPrice - item.price) * item.quantity
        }
        return sum
      }, 0)
  }, [items, isEcommerceEnabled])

  const currency = activeCurrency

  const saveCart = useCallback((newItems: CartItem[]) => {
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(newItems))
      }
    } catch {
      // Ignore storage errors
    }
    emitCartChange()
  }, [])

  const [isSyncing, setIsSyncing] = useState(false)
  const lastSyncTimeRef = useRef<number>(0)

  const refreshCart = useCallback(
    async (forcedCurrency?: string) => {
      if (!isEcommerceEnabled || items.length === 0) return

      const targetCurr = (forcedCurrency || activeCurrency || 'USD').toUpperCase()

      const now = Date.now()
      if (now - lastSyncTimeRef.current < 500 && !forcedCurrency) return
      lastSyncTimeRef.current = now

      setIsSyncing(true)
      try {
        const res = await syncCartAction({
          items: items.map((i) => ({
            id: i.id,
            productId: i.productId,
            variantId: i.variantId,
            quantity: i.quantity,
            currency: targetCurr,
          })),
          preferredCurrency: targetCurr,
        })

        if (res.success && res.data?.items) {
          const freshItems = res.data.items
          let hasChanges = false
          let hasNewPriceAlerts = false
          const nextItems: CartItem[] = []

          for (const current of items) {
            const fresh = freshItems.find((f) => f.id === current.id)
            if (!fresh) {
              nextItems.push(current)
              continue
            }

            if (!fresh.exists) {
              // Product was deleted from Payload CMS
              hasChanges = true
              continue
            }

            const isItemAvailable = isSyncedCartItemAvailable(fresh)
            const freshMaxInventory = getMaxPurchasableQuantity(fresh.maxInventory)
            const availabilityChanged = current.isAvailable !== isItemAvailable
            const priceChanged =
              fresh.price !== current.price || current.currency !== fresh.currency
            const compareAtChanged = fresh.compareAtPrice !== current.compareAtPrice
            const titleChanged = Boolean(fresh.title && fresh.title !== current.title)
            const variantTitleChanged = fresh.variantTitle !== current.variantTitle
            const maxInventoryChanged = freshMaxInventory !== current.maxInventory
            const resolvedFreshIsSub =
              typeof fresh.isSubscription === 'boolean'
                ? fresh.isSubscription
                : Boolean(current.isSubscription)
            const resolvedFreshInterval = resolvedFreshIsSub
              ? fresh.subscriptionInterval || current.subscriptionInterval || 'month'
              : undefined
            const subscriptionChanged =
              Boolean(current.isSubscription) !== resolvedFreshIsSub ||
              (resolvedFreshIsSub && current.subscriptionInterval !== resolvedFreshInterval)
            const shippingFlagChanged =
              (typeof fresh.shippable === 'boolean' && fresh.shippable !== current.shippable) ||
              (typeof fresh.requiresShipping === 'boolean' &&
                fresh.requiresShipping !== current.requiresShipping) ||
              (fresh.shippingRule !== undefined && fresh.shippingRule !== current.shippingRule)
            const prevRawHasBrokenThumbnail =
              Boolean(current.thumbnail) && !resolveRenderableMedia(current.thumbnail)
            const normalizedFreshThumbnail = normalizeCartThumbnail(fresh.thumbnail)
            const currentThumbIdentity = getRenderableMediaIdentity(current.thumbnail)
            const freshThumbIdentity = getRenderableMediaIdentity(normalizedFreshThumbnail)
            const thumbnailChanged =
              prevRawHasBrokenThumbnail ||
              (normalizedFreshThumbnail != null && currentThumbIdentity !== freshThumbIdentity)

            let priceAlert = current.priceAlert || null
            if (priceChanged && isItemAvailable && current.currency === fresh.currency) {
              priceAlert = {
                oldPrice: current.price,
                newPrice: fresh.price,
                difference: fresh.price - current.price,
                updatedAt: now,
              }
              hasChanges = true
              hasNewPriceAlerts = true
            }

            let newQty = current.quantity
            if (freshMaxInventory != null && freshMaxInventory >= 0 && newQty > freshMaxInventory) {
              newQty = freshMaxInventory
              hasChanges = true
            }

            if (
              compareAtChanged ||
              titleChanged ||
              variantTitleChanged ||
              maxInventoryChanged ||
              availabilityChanged ||
              subscriptionChanged ||
              shippingFlagChanged ||
              thumbnailChanged ||
              current.currency !== fresh.currency
            ) {
              hasChanges = true
            }

            nextItems.push(
              mergeSyncedCartItemFields(
                current,
                fresh,
                targetCurr,
                newQty,
                priceAlert,
                isItemAvailable,
              ),
            )
          }

          if (hasChanges) {
            saveCart(nextItems)
            if (hasNewPriceAlerts) {
              toast.info('Price notice: One or more items in your cart had a price update.', {
                duration: 5000,
              })
            }
          }
        }
      } catch {
        // Ignore network / sync error silently
      } finally {
        setIsSyncing(false)
      }
    },
    [isEcommerceEnabled, items, saveCart, activeCurrency],
  )

  const validateCartBeforePayment = useCallback(async (): Promise<ValidateCartResult> => {
    if (!isEcommerceEnabled || items.length === 0) {
      return {
        hasPriceChanges: false,
        hasUnavailableItems: false,
        hasInventoryAdjustments: false,
        changedItems: [],
        freshItems: items,
        newSubtotal: subtotal,
      }
    }

    try {
      const res = await syncCartAction({
        items: items.map((i) => ({
          id: i.id,
          productId: i.productId,
          variantId: i.variantId,
          quantity: i.quantity,
          currency: activeCurrency,
        })),
        preferredCurrency: activeCurrency,
      })

      if (!res.success || !res.data?.items) {
        return {
          hasPriceChanges: false,
          hasUnavailableItems: false,
          hasInventoryAdjustments: false,
          changedItems: [],
          freshItems: items,
          newSubtotal: subtotal,
        }
      }

      const freshItemsData = res.data.items
      let hasPriceChanges = false
      let hasUnavailableItems = false
      let hasInventoryAdjustments = false
      const changedItems: ValidateCartResult['changedItems'] = []
      const nextItems: CartItem[] = []
      const now = Date.now()

      for (const current of items) {
        const fresh = freshItemsData.find((f) => f.id === current.id)
        if (!fresh || !fresh.exists || !isSyncedCartItemAvailable(fresh)) {
          hasUnavailableItems = true
          continue
        }

        let priceAlert = current.priceAlert || null
        if (fresh.price !== current.price) {
          hasPriceChanges = true
          priceAlert = {
            oldPrice: current.price,
            newPrice: fresh.price,
            difference: fresh.price - current.price,
            updatedAt: now,
          }
          changedItems.push({
            id: current.id,
            title: fresh.title || current.title,
            oldPrice: current.price,
            newPrice: fresh.price,
            currency: fresh.currency || current.currency,
          })
        }

        const freshMaxInventory = getMaxPurchasableQuantity(fresh.maxInventory)
        let newQty = current.quantity
        if (freshMaxInventory != null && freshMaxInventory >= 0 && newQty > freshMaxInventory) {
          newQty = freshMaxInventory
          hasInventoryAdjustments = true
        }

        nextItems.push(
          mergeSyncedCartItemFields(current, fresh, activeCurrency, newQty, priceAlert, true),
        )
      }

      const newSubtotal = nextItems.reduce((sum, item) => sum + item.price * item.quantity, 0)

      if (hasPriceChanges || hasUnavailableItems || hasInventoryAdjustments) {
        saveCart(nextItems)
      }

      return {
        hasPriceChanges,
        hasUnavailableItems,
        hasInventoryAdjustments,
        changedItems,
        freshItems: nextItems,
        newSubtotal,
      }
    } catch {
      return {
        hasPriceChanges: false,
        hasUnavailableItems: false,
        hasInventoryAdjustments: false,
        changedItems: [],
        freshItems: items,
        newSubtotal: subtotal,
      }
    }
  }, [isEcommerceEnabled, items, subtotal, saveCart, activeCurrency])

  const dismissPriceAlert = useCallback(
    (id: string) => {
      saveCart(items.map((i) => (i.id === id ? { ...i, priceAlert: null } : i)))
    },
    [items, saveCart],
  )

  const clearAllPriceAlerts = useCallback(() => {
    saveCart(items.map((i) => ({ ...i, priceAlert: null })))
  }, [items, saveCart])

  const hasPriceAlerts = useMemo(() => items.some((i) => Boolean(i.priceAlert)), [items])

  const openDrawer = useCallback(() => {
    if (!isEcommerceEnabled) return
    setIsDrawerOpenState(true)
    void refreshCart(activeCurrency)
  }, [isEcommerceEnabled, refreshCart, activeCurrency])

  // Automatically refresh cart when active storefront currency changes
  const prevCurrencyRef = useRef(activeCurrency)
  useEffect(() => {
    if (prevCurrencyRef.current !== activeCurrency) {
      prevCurrencyRef.current = activeCurrency
      if (items.length > 0) {
        void refreshCart(activeCurrency)
      }
    }
  }, [activeCurrency, items.length, refreshCart])

  // Listen to global currency-changed event across the window
  useEffect(() => {
    if (typeof window === 'undefined') return
    const handleCurrencyChange = (e: any) => {
      const code = e?.detail?.currency || activeCurrency
      if (items.length > 0) {
        void refreshCart(code)
      }
    }
    window.addEventListener('currency-changed', handleCurrencyChange)
    return () => window.removeEventListener('currency-changed', handleCurrencyChange)
  }, [items.length, refreshCart, activeCurrency])

  // Automatically refresh cart when client loads with items
  useEffect(() => {
    if (isLoaded && items.length > 0) {
      void refreshCart(activeCurrency)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded])

  // Automatically refresh cart when window regains focus (e.g. after updating price in admin panel)
  useEffect(() => {
    if (typeof window === 'undefined') return

    const handleFocus = () => {
      if (items.length > 0) {
        void refreshCart(activeCurrency)
      }
    }

    window.addEventListener('focus', handleFocus)
    return () => window.removeEventListener('focus', handleFocus)
  }, [items.length, refreshCart, activeCurrency])

  const addItem = useCallback(
    (item: Omit<CartItem, 'quantity'> & { quantity?: number }) => {
      if (!isEcommerceEnabled) return
      if (
        item.price === undefined ||
        item.price === null ||
        item.price < 0 ||
        (item as any).isAvailable === false
      ) {
        toast.error('This product is out of stock or unavailable in the selected currency.')
        return
      }

      const resolvedIsSub = Boolean(item.isSubscription)
      const resolvedSubInterval = resolvedIsSub ? item.subscriptionInterval || 'month' : undefined

      // Guard against combining different Stripe subscription billing intervals in a single checkout
      if (resolvedIsSub) {
        const existingSub = items.find((i) => i.isSubscription === true)
        const existingInterval = existingSub?.subscriptionInterval || 'month'
        const incomingInterval = resolvedSubInterval || 'month'
        if (existingSub && existingInterval !== incomingInterval) {
          toast.error(
            `You already have a ${existingInterval}ly subscription in your cart. Subscriptions with different billing cycles (${existingInterval} vs ${incomingInterval}) must be purchased in separate checkouts.`,
            { duration: 6000 },
          )
          return
        }
      }

      const nextItems = mergeAddedCartItem(items, item)
      saveCart(nextItems)
    },
    [items, saveCart, isEcommerceEnabled],
  )

  const removeItem = useCallback(
    (id: string) => {
      if (!isEcommerceEnabled) return
      saveCart(items.filter((i) => i.id !== id))
    },
    [items, saveCart, isEcommerceEnabled],
  )

  const updateQuantity = useCallback(
    (id: string, newQuantity: number) => {
      if (!isEcommerceEnabled) return
      if (newQuantity <= 0) {
        saveCart(items.filter((i) => i.id !== id))
        return
      }
      saveCart(
        items.map((i) => {
          if (i.id !== id) return i
          const max = i.maxInventory != null && i.maxInventory >= 0 ? i.maxInventory : Infinity
          return {
            ...i,
            quantity: Math.min(newQuantity, max),
          }
        }),
      )
    },
    [items, saveCart, isEcommerceEnabled],
  )

  const clearCart = useCallback(() => {
    saveCart([])
  }, [saveCart])

  const value = useMemo(
    () => ({
      items,
      totalCount,
      subtotal,
      totalSavings,
      currency,
      isLoaded,
      isSyncing,
      isDrawerOpen,
      hasPriceAlerts,
      setIsDrawerOpen,
      openDrawer,
      closeDrawer,
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
      refreshCart,
      dismissPriceAlert,
      clearAllPriceAlerts,
      validateCartBeforePayment,
    }),
    [
      items,
      totalCount,
      subtotal,
      totalSavings,
      currency,
      isLoaded,
      isSyncing,
      isDrawerOpen,
      hasPriceAlerts,
      setIsDrawerOpen,
      openDrawer,
      closeDrawer,
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
      refreshCart,
      dismissPriceAlert,
      clearAllPriceAlerts,
      validateCartBeforePayment,
    ],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

const defaultCartContext: CartContextType = {
  items: [],
  totalCount: 0,
  subtotal: 0,
  totalSavings: 0,
  currency: 'USD',
  isLoaded: false,
  isSyncing: false,
  isDrawerOpen: false,
  hasPriceAlerts: false,
  setIsDrawerOpen: () => {},
  openDrawer: () => {},
  closeDrawer: () => {},
  addItem: () => {},
  removeItem: () => {},
  updateQuantity: () => {},
  clearCart: () => {},
  refreshCart: async () => {},
  dismissPriceAlert: () => {},
  clearAllPriceAlerts: () => {},
  validateCartBeforePayment: async () => ({
    hasPriceChanges: false,
    hasUnavailableItems: false,
    hasInventoryAdjustments: false,
    changedItems: [],
    freshItems: [],
    newSubtotal: 0,
  }),
}

export const useCart = (): CartContextType => {
  const ctx = useContext(CartContext)
  return ctx ?? defaultCartContext
}
