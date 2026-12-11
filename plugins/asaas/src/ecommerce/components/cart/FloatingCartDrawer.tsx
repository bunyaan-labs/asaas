'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  useCart,
  buildCartCheckoutPayload,
  analyzeCartComposition,
} from '@/ecommerce/providers/Cart.provider'
import { useCheckout } from '@/ecommerce/providers/Checkout.provider'
import { useAppSettings } from '@/essentials/providers/AppSettings.provider'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useTheme } from '@/theme/providers/Theme.provider'
import { usePageUrls } from '@/core/hooks/usePageUrls'
import { formatAmount } from '@/core'
import { resolveRenderableMedia } from '@/ecommerce/utils/productGallery'
import { MediaRenderer } from '@/ui'
import { AsaasButton } from '@/ui'
import { ClearCartConfirmDialog } from '@/ecommerce/components/cart/ClearCartConfirmDialog'
import { cn } from '@/core'
import {
  Sheet,
  SheetContent as SheetContentIcon,
  SheetHeader as SheetHeaderIcon,
  SheetTitle as SheetTitleIcon,
  SheetFooter,
} from '@/ui'
import { AlertCircle, X } from 'lucide-react'
import {
  ShoppingCart as ShoppingCartIcon,
  ShoppingBag,
  Trash2 as Trash2Icon,
  ArrowRight,
  ArrowLeft,
  Minus,
  Plus as PlusIcon,
  Lock as LockIcon,
} from 'lucide-react'

export const FloatingCartDrawer: React.FC = () => {
  const router = useRouter()
  const { settings } = useAppSettings()
  const { t, dir } = useLocale()
  const { buttons, palette } = useTheme()
  const { cart: cartUrl, checkout: checkoutUrl } = usePageUrls()
  const primaryButtonTheme = buttons?.primary ?? {
    backgroundColor: palette?.primary || 'var(--primary)',
    color: 'var(--primary-foreground, #ffffff)',
  }
  const {
    items,
    totalCount,
    subtotal,
    totalSavings,
    currency,
    isLoaded,
    isDrawerOpen,
    setIsDrawerOpen,
    updateQuantity,
    removeItem,
    clearCart,
    dismissPriceAlert,
  } = useCart()

  const { startCheckout, addToCart: addCheckoutItems, clearCart: clearCheckout } = useCheckout()
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState(false)

  const handleDrawerOpenChange = (open: boolean) => {
    if (!open) {
      setIsClearConfirmOpen(false)
    }
    setIsDrawerOpen(open)
  }

  const isRtl = dir === 'rtl'
  const ArrowForward = isRtl ? ArrowLeft : ArrowRight

  const hasUnavailableItems = items.some(
    (i) => i.isAvailable === false || i.price == null || i.price < 0,
  )
  const cartComposition = analyzeCartComposition(items)

  const handleProceedToCheckout = () => {
    if (items.length === 0 || hasUnavailableItems || cartComposition.hasConflictingIntervals) return

    clearCheckout()
    const { checkoutItems, checkoutData } = buildCartCheckoutPayload(items, currency || 'usd')
    addCheckoutItems(checkoutItems)
    startCheckout(checkoutData)

    setIsDrawerOpen(false)
    router.push(checkoutUrl)
  }

  const handleViewCart = () => {
    setIsDrawerOpen(false)
    router.push(cartUrl)
  }

  // Only render floating trigger when eCommerce is enabled and there is at least one item
  if (settings?.enableEcommerce === false || !isLoaded || totalCount === 0) {
    return null
  }

  return (
    <>
      {/* ── Floating Cart Trigger Button ────────────────────────────── */}
      <aside aria-label="Shopping Cart">
        <button
          onClick={() => setIsDrawerOpen(true)}
          style={{
            backgroundColor: primaryButtonTheme.backgroundColor,
            color: primaryButtonTheme.color,
            borderColor: primaryButtonTheme.borderColor || 'transparent',
          }}
          className={cn(
            'fixed bottom-24 z-40 flex size-14 items-center justify-center rounded-full',
            'shadow-2xl ring-4 ring-primary/20',
            'transition-all duration-300 hover:scale-110 active:scale-95 focus:outline-none focus:ring-4 focus:ring-primary/40',
            isRtl ? 'left-6' : 'right-6',
          )}
          aria-label={`Open shopping cart with ${totalCount} items`}
        >
          <ShoppingCartIcon
            className="size-6"
            aria-hidden
            style={{ color: primaryButtonTheme.color }}
          />

          {/* Item Count Badge */}
          <span
            className={cn(
              'absolute -top-1 flex min-w-5 h-5 items-center justify-center rounded-full bg-destructive px-1.5 text-[11px] font-extrabold text-white ring-2 ring-background',
              isRtl ? '-left-1' : '-right-1',
            )}
          >
            {totalCount > 99 ? '99+' : totalCount}
          </span>
        </button>
      </aside>

      {/* ── Side Drawer ────────────────────────────────────────────── */}
      <Sheet open={isDrawerOpen} onOpenChange={handleDrawerOpenChange}>
        <SheetContentIcon
          side={isRtl ? 'left' : 'right'}
          closeOnOutsideClick={false}
          className="flex w-full flex-col p-0 sm:max-w-md"
        >
          {/* Header */}
          <SheetHeaderIcon className="border-b border-border px-5 py-4">
            <div className="flex items-center justify-between pe-8">
              <div className="flex items-center gap-2">
                <SheetTitleIcon className="text-lg font-bold text-foreground">
                  {t('cart.title') ?? 'Shopping Cart'}
                </SheetTitleIcon>
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">
                  {totalCount}
                </span>
              </div>
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={() => setIsClearConfirmOpen(true)}
                  data-testid="drawer-clear-cart-button"
                  className="cursor-pointer text-xs font-medium text-muted-foreground hover:text-destructive transition-colors"
                >
                  {t('cart.clearCart') ?? 'Clear'}
                </button>
              )}
            </div>
          </SheetHeaderIcon>

          {/* Items List (Scrollable) */}
          <div className="flex-1 overflow-y-auto px-5 py-4">
            {items.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center py-12">
                <div className="flex size-16 items-center justify-center rounded-full bg-muted text-muted-foreground mb-4">
                  <ShoppingBag className="size-8 opacity-40" />
                </div>
                <p className="font-semibold text-foreground">
                  {t('cart.emptyTitle') ?? 'Your cart is empty'}
                </p>
                <p className="mt-1 text-xs text-muted-foreground max-w-xs">
                  {t('cart.emptySubtitle') ??
                    'Looks like you haven’t added any items to your cart yet.'}
                </p>
                <div className="mt-6">
                  <AsaasButton
                    href="/products"
                    onClick={() => setIsDrawerOpen(false)}
                    variant="primary"
                    size="small"
                    label={t('cart.startShopping') ?? 'Explore Products'}
                    dir={dir}
                  />
                </div>
              </div>
            ) : (
              <div className="flex flex-col divide-y divide-border/60">
                {items.map((item) => {
                  const isItemUnavailable =
                    item.isAvailable === false || item.price == null || item.price < 0
                  const lineTotal = (item.price || 0) * item.quantity
                  const unitPriceFormatted = isItemUnavailable
                    ? '—'
                    : item.price === 0
                      ? 'Free'
                      : formatAmount(item.price, item.currency)
                  const compareAtFormatted =
                    !isItemUnavailable && item.compareAtPrice && item.compareAtPrice > item.price
                      ? formatAmount(item.compareAtPrice, item.currency)
                      : null
                  const lineTotalFormatted = isItemUnavailable
                    ? '—'
                    : lineTotal === 0
                      ? 'Free'
                      : formatAmount(lineTotal, item.currency)

                  return (
                    <div
                      key={item.id}
                      className={cn(
                        'flex gap-3 py-3.5 first:pt-0 last:pb-0',
                        isItemUnavailable && 'opacity-85',
                      )}
                    >
                      {/* Thumbnail */}
                      <Link
                        href={`/products/${item.slug}`}
                        onClick={() => setIsDrawerOpen(false)}
                        className="relative size-16 shrink-0 overflow-hidden rounded-xl border border-border bg-muted"
                      >
                        {(() => {
                          const thumbnailSrc = resolveRenderableMedia(item.thumbnail)
                          return thumbnailSrc ? (
                            <MediaRenderer
                              src={thumbnailSrc}
                              collection={
                                item.collection === 'services' ? 'service-media' : 'product-media'
                              }
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                              <ShoppingBag className="size-5 opacity-40" />
                            </div>
                          )
                        })()}
                      </Link>

                      {/* Details */}
                      <div className="flex flex-1 flex-col justify-between min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            href={`/products/${item.slug}`}
                            onClick={() => setIsDrawerOpen(false)}
                            className="font-semibold text-foreground hover:text-primary transition-colors text-sm line-clamp-1"
                          >
                            {item.title}
                          </Link>
                          <button
                            onClick={() => removeItem(item.id)}
                            className="text-muted-foreground hover:text-destructive transition-colors shrink-0 p-1 -mt-1 -me-1"
                            aria-label={`Remove ${item.title}`}
                          >
                            <Trash2Icon className="size-3.5" />
                          </button>
                        </div>

                        {item.variantTitle && (
                          <span className="text-[11px] text-muted-foreground">
                            {item.variantTitle}
                          </span>
                        )}

                        {item.isSubscription && (
                          <span className="inline-flex w-fit items-center rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary mt-0.5">
                            {dir === 'rtl'
                              ? item.subscriptionInterval === 'year'
                                ? 'اشتراك سنوي'
                                : 'اشتراك شهري'
                              : `${item.subscriptionInterval || 'month'}ly subscription`}
                          </span>
                        )}

                        {isItemUnavailable && (
                          <span className="inline-flex w-fit items-center rounded-md bg-destructive/10 text-destructive dark:bg-destructive/20 dark:text-red-400 px-1.5 py-0.5 text-[10px] font-semibold">
                            Out of stock in {currency}
                          </span>
                        )}

                        {item.priceAlert && (
                          <div className="mt-1.5 flex items-center justify-between gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[11px] text-amber-900 dark:text-amber-200 animate-in fade-in">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <AlertCircle className="size-3 shrink-0 text-amber-600 dark:text-amber-400" />
                              <span className="truncate">
                                {t('cart.priceChanged', 'Price updated:')}{' '}
                                <span className="line-through opacity-70">
                                  {formatAmount(item.priceAlert.oldPrice, item.currency)}
                                </span>
                                {' ➔ '}
                                <span className="font-bold text-foreground">
                                  {formatAmount(item.priceAlert.newPrice, item.currency)}
                                </span>
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                dismissPriceAlert(item.id)
                              }}
                              className="shrink-0 p-0.5 text-muted-foreground hover:text-foreground transition-colors"
                              aria-label="Dismiss price alert"
                            >
                              <X className="size-3" />
                            </button>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2 pt-2">
                          {/* Quantity Stepper & Numeric Input */}
                          <div className="flex items-center rounded-lg border border-border bg-background overflow-hidden">
                            <button
                              onClick={() => updateQuantity(item.id, item.quantity - 1)}
                              className="flex size-6 items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="size-3" />
                            </button>
                            <input
                              type="number"
                              min={1}
                              max={
                                item.maxInventory != null && item.maxInventory >= 0
                                  ? item.maxInventory
                                  : 999
                              }
                              value={item.quantity}
                              onChange={(e) => {
                                const val = parseInt(e.target.value, 10)
                                if (!isNaN(val)) {
                                  updateQuantity(item.id, val)
                                }
                              }}
                              className="w-8 border-x border-border bg-transparent text-center text-xs font-bold text-foreground focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                              aria-label="Item quantity"
                            />
                            <button
                              onClick={() => updateQuantity(item.id, item.quantity + 1)}
                              disabled={
                                item.maxInventory != null &&
                                item.maxInventory >= 0 &&
                                item.quantity >= item.maxInventory
                              }
                              className="flex size-6 items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors disabled:opacity-40"
                              aria-label="Increase quantity"
                            >
                              <PlusIcon className="size-3" />
                            </button>
                          </div>

                          {/* Price */}
                          <div className="flex items-baseline gap-1.5 text-end">
                            {compareAtFormatted && (
                              <span className="text-[11px] text-muted-foreground line-through">
                                {compareAtFormatted}
                              </span>
                            )}
                            <span className="text-sm font-bold text-foreground">
                              {lineTotalFormatted}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Footer */}
          {items.length > 0 && (
            <SheetFooter className="border-t border-border bg-muted/20 p-5">
              <div className="flex w-full flex-col gap-3">
                {/* Subtotal & Savings */}
                <div className="flex flex-col gap-1.5 text-sm">
                  <div className="flex justify-between font-bold text-foreground">
                    <span>{t('cart.subtotal') ?? 'Subtotal'}</span>
                    <span className="text-base text-primary">
                      {formatAmount(subtotal, currency)}
                    </span>
                  </div>

                  {totalSavings > 0 && (
                    <div className="flex justify-between text-xs text-emerald-600 dark:text-emerald-400">
                      <span>{t('cart.savings') ?? 'Total Savings'}</span>
                      <span className="font-semibold">-{formatAmount(totalSavings, currency)}</span>
                    </div>
                  )}

                  <p className="text-[11px] text-muted-foreground">
                    {t('cart.taxNote') ?? 'Taxes and shipping calculated at checkout.'}
                  </p>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-col gap-2 pt-1">
                  {cartComposition.hasConflictingIntervals && (
                    <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive font-medium leading-relaxed">
                      {dir === 'rtl'
                        ? 'تحتوي السلة على اشتراكات بدورات فوترة مختلفة. يرجى توحيد دورة الاشتراك لإتمام الدفع.'
                        : 'Cart has subscriptions with conflicting billing cycles. Please keep one billing cycle per checkout.'}
                    </div>
                  )}
                  {cartComposition.isMixedCart && !cartComposition.hasConflictingIntervals && (
                    <div className="rounded-xl border border-primary/20 bg-primary/5 p-2.5 text-[11px] text-foreground/80 leading-relaxed">
                      {dir === 'rtl'
                        ? 'سلة مختلطة: دفعة واحدة الآن وينشئ النظام طلبين وإيميلين منفصلين (للمنتجات العادية وللاشتراكات).'
                        : 'Mixed cart: 1 payment now creates 2 separate orders & emails (regular items + subscriptions).'}
                    </div>
                  )}
                  {hasUnavailableItems && (
                    <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive font-medium leading-relaxed">
                      Some items in your cart are out of stock in {currency}. Please remove them to
                      proceed.
                    </div>
                  )}
                  <AsaasButton
                    onClick={handleProceedToCheckout}
                    variant="primary"
                    size="medium"
                    disabled={hasUnavailableItems || cartComposition.hasConflictingIntervals}
                    label={t('cart.proceedToCheckout') ?? 'Proceed to Checkout'}
                    icon={<ArrowForward className="size-4" aria-hidden />}
                    iconPosition="right"
                    className="w-full justify-center"
                    dir={dir}
                  />
                  <AsaasButton
                    onClick={handleViewCart}
                    variant="outline"
                    size="medium"
                    label={t('cart.title') ?? 'View Cart'}
                    className="w-full justify-center"
                    dir={dir}
                  />
                </div>

                <div className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground pt-1">
                  <LockIcon className="size-3 text-primary" />
                  <span>{t('cart.secureCheckout') ?? 'Secure & encrypted checkout'}</span>
                </div>
              </div>
            </SheetFooter>
          )}
          <ClearCartConfirmDialog
            open={isClearConfirmOpen}
            onOpenChange={setIsClearConfirmOpen}
            itemCount={totalCount}
            onConfirm={clearCart}
          />
        </SheetContentIcon>
      </Sheet>
    </>
  )
}

export default FloatingCartDrawer
