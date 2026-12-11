'use client'

import React, { useEffect, useState } from 'react'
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
import { formatAmount } from '@/core'
import { usePageUrl } from '@/core/hooks/usePageUrls'
import { resolveRenderableMedia } from '@/ecommerce/utils/productGallery'
import { MediaRenderer } from '@/ui'
import { AsaasButton } from '@/ui'
import { ClearCartConfirmDialog } from '@/ecommerce/components/cart/ClearCartConfirmDialog'

import {
  Breadcrumb,
  BreadcrumbItem as BreadcrumbItemIcon,
  BreadcrumbLink as BreadcrumbLinkIcon,
  BreadcrumbList as BreadcrumbListIcon,
  BreadcrumbPage as BreadcrumbPageIcon,
  BreadcrumbSeparator as BreadcrumbSeparatorIcon,
} from '@/ui'
import { cn } from '@/core'
import { AlertTriangle, AlertCircle as AlertCircleIcon, X } from 'lucide-react'
import {
  ShoppingBag as ShoppingBagIcon,
  Trash2 as Trash2Icon,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Truck,
  Lock as LockIcon,
  Minus,
  Plus as PlusIcon,
} from 'lucide-react'

export interface CartViewProps {
  title?: React.ReactNode
}

export const CartView: React.FC<CartViewProps> = ({ title }) => {
  const router = useRouter()
  const { settings } = useAppSettings()
  const { t, dir } = useLocale()
  const checkoutUrl = usePageUrl('checkout')

  useEffect(() => {
    if (settings?.enableEcommerce === false) {
      router.replace('/')
    }
  }, [settings?.enableEcommerce, router])
  const {
    items,
    totalCount,
    subtotal,
    totalSavings,
    currency,
    isLoaded,
    hasPriceAlerts,
    updateQuantity,
    removeItem,
    clearCart,
    refreshCart,
    dismissPriceAlert,
    clearAllPriceAlerts,
  } = useCart()

  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState(false)

  useEffect(() => {
    void refreshCart()
  }, [refreshCart])

  const { startCheckout, addToCart: addCheckoutItems, clearCart: clearCheckout } = useCheckout()

  const isRtl = dir === 'rtl'
  const ArrowForward = isRtl ? ArrowLeft : ArrowRight
  const ArrowBack = isRtl ? ArrowRight : ArrowLeft

  const hasUnavailableItems = items.some(
    (i) => i.isAvailable === false || i.price == null || i.price < 0,
  )
  const cartComposition = analyzeCartComposition(items)

  const handleProceedToCheckout = () => {
    if (items.length === 0 || hasUnavailableItems || cartComposition.hasConflictingIntervals) return

    clearCheckout()
    const { checkoutItems, checkoutData } = buildCartCheckoutPayload(items, currency)
    addCheckoutItems(checkoutItems)
    startCheckout(checkoutData)

    router.push(checkoutUrl)
  }

  if (!isLoaded) {
    return (
      <div className="container py-24">
        <div className="flex min-h-[300px] items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      </div>
    )
  }

  // ── Empty State ────────────────────────────────────────────────────────
  if (items.length === 0) {
    return (
      <>
        <div className="container py-16 md:py-24">
          <Breadcrumb className="mb-8">
            <BreadcrumbListIcon>
              <BreadcrumbItemIcon>
                <BreadcrumbLinkIcon asChild>
                  <Link href="/">{t('common.home') ?? 'Home'}</Link>
                </BreadcrumbLinkIcon>
              </BreadcrumbItemIcon>
              <BreadcrumbSeparatorIcon />
              <BreadcrumbItemIcon>
                <BreadcrumbPageIcon>{t('cart.title') ?? 'Shopping Cart'}</BreadcrumbPageIcon>
              </BreadcrumbItemIcon>
            </BreadcrumbListIcon>
          </Breadcrumb>

          <div className="mx-auto flex max-w-lg flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-card/60 p-12 text-center shadow-sm">
            <div className="flex size-20 items-center justify-center rounded-full bg-primary/10 text-primary mb-6">
              <ShoppingBagIcon className="size-10" aria-hidden />
            </div>
            <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
              {t('cart.emptyTitle') ?? 'Your cart is empty'}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {t('cart.emptySubtitle') ??
                "Looks like you haven't added any items to your cart yet."}
            </p>
            <div className="mt-8">
              <AsaasButton
                href="/products"
                variant="primary"
                size="large"
                label={t('cart.startShopping') ?? 'Explore Products'}
                icon={<ArrowForward className="size-4" aria-hidden />}
                iconPosition="right"
                dir={dir}
              />
            </div>
          </div>
        </div>

        <ClearCartConfirmDialog
          open={isClearConfirmOpen}
          onOpenChange={setIsClearConfirmOpen}
          itemCount={totalCount}
          onConfirm={clearCart}
        />
      </>
    )
  }

  // ── Active Cart View ───────────────────────────────────────────────────
  return (
    <div className="container py-12 md:py-20">
      {/* Breadcrumb */}
      <Breadcrumb className="mb-6">
        <BreadcrumbListIcon>
          <BreadcrumbItemIcon>
            <BreadcrumbLinkIcon asChild>
              <Link href="/">{t('common.home') ?? 'Home'}</Link>
            </BreadcrumbLinkIcon>
          </BreadcrumbItemIcon>
          <BreadcrumbSeparatorIcon />
          <BreadcrumbItemIcon>
            <BreadcrumbLinkIcon asChild>
              <Link href="/products">{t('products.title') ?? 'Products'}</Link>
            </BreadcrumbLinkIcon>
          </BreadcrumbItemIcon>
          <BreadcrumbSeparatorIcon />
          <BreadcrumbItemIcon>
            <BreadcrumbPageIcon>{t('cart.title') ?? 'Shopping Cart'}</BreadcrumbPageIcon>
          </BreadcrumbItemIcon>
        </BreadcrumbListIcon>
      </Breadcrumb>

      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6 mb-8">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground lg:text-4xl">
            {title || t('cart.title') || 'Shopping Cart'}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {totalCount === 1
              ? (t('cart.singleItem') ?? '1 item')
              : (t('cart.itemsCount')?.replace('{count}', String(totalCount)) ??
                `${totalCount} items`)}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsClearConfirmOpen(true)}
          data-testid="clear-cart-button"
          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-destructive transition-colors"
        >
          <Trash2Icon className="size-3.5" aria-hidden />
          {t('cart.clearCart') ?? 'Clear Cart'}
        </button>
      </div>

      {/* Main Grid: Cart items & Order summary */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Left: Cart Items List */}
        <div className="lg:col-span-8 flex flex-col gap-4">
          {hasPriceAlerts && (
            <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-amber-950 dark:text-amber-200 animate-in fade-in">
              <AlertTriangle className="size-5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <div className="flex-1 text-sm">
                <p className="font-bold">{t('cart.priceNoticeTitle', 'Price Adjustment Notice')}</p>
                <p className="text-xs text-amber-900/90 dark:text-amber-300/90 mt-0.5">
                  {t(
                    'cart.priceNoticeDesc',
                    'Prices for one or more items in your cart have been updated to reflect current pricing. Your subtotal has been recalculated.',
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={clearAllPriceAlerts}
                className="text-xs font-semibold text-amber-700 hover:text-amber-900 dark:text-amber-300 dark:hover:text-amber-100 underline underline-offset-2 shrink-0"
              >
                {t('cart.dismissAll', t('general.dismiss', 'Dismiss All'))}
              </button>
            </div>
          )}

          {items.map((item) => {
            const isItemUnavailable =
              item.isAvailable === false || item.price == null || item.price < 0
            const lineTotal = (item.price || 0) * item.quantity
            const unitPriceFormatted = isItemUnavailable
              ? '—'
              : item.price === 0
                ? (t('cart.free', 'Free') as string) || 'Free'
                : formatAmount(item.price, item.currency)
            const compareAtFormatted =
              !isItemUnavailable && item.compareAtPrice && item.compareAtPrice > item.price
                ? formatAmount(item.compareAtPrice, item.currency)
                : null
            const lineTotalFormatted = isItemUnavailable
              ? '—'
              : lineTotal === 0
                ? (t('cart.free', 'Free') as string) || 'Free'
                : formatAmount(lineTotal, item.currency)

            return (
              <div
                key={item.id}
                className={cn(
                  'flex flex-col gap-4 rounded-2xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 shadow-sm transition-all',
                  isItemUnavailable
                    ? 'border-destructive/40 bg-destructive/5'
                    : 'border-border hover:border-border/80',
                )}
              >
                {/* Thumbnail & Titles */}
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <Link
                    href={`/products/${item.slug}`}
                    className="relative size-20 shrink-0 overflow-hidden rounded-xl border border-border bg-muted"
                  >
                    {(() => {
                      const thumbnailSrc = resolveRenderableMedia(item.thumbnail)
                      return thumbnailSrc ? (
                        <MediaRenderer
                          src={thumbnailSrc}
                          collection={item.collection === 'services' ? 'service-media' : 'product-media'}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                          <ShoppingBagIcon className="size-6 opacity-40" />
                        </div>
                      )
                    })()}
                  </Link>

                  <div className="flex flex-col gap-1 min-w-0 flex-1">
                    <Link
                      href={`/products/${item.slug}`}
                      className="font-bold text-foreground hover:text-primary transition-colors text-base line-clamp-1"
                    >
                      {item.title}
                    </Link>

                    {item.variantTitle && (
                      <span className="inline-flex w-fit items-center rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                        {item.variantTitle}
                      </span>
                    )}

                    {item.isSubscription && (
                      <span className="inline-flex w-fit items-center rounded-md bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                        {dir === 'rtl'
                          ? item.subscriptionInterval === 'year'
                            ? 'اشتراك سنوي متجدد'
                            : item.subscriptionInterval === 'week'
                              ? 'اشتراك أسبوعي متجدد'
                              : 'اشتراك شهري متجدد'
                          : `Auto-renewing ${item.subscriptionInterval || 'month'}ly`}
                      </span>
                    )}

                    {isItemUnavailable && (
                      <span className="inline-flex w-fit items-center rounded-md bg-destructive/10 text-destructive dark:bg-destructive/20 dark:text-red-400 px-2 py-0.5 text-xs font-semibold">
                        {dir === 'rtl'
                          ? `غير متوفر بعملة ${currency}`
                          : `Out of stock in ${currency}`}
                      </span>
                    )}

                    <div className="flex items-baseline gap-2 pt-0.5">
                      <span
                        className={cn(
                          'text-sm font-semibold',
                          isItemUnavailable ? 'text-muted-foreground' : 'text-primary',
                        )}
                      >
                        {unitPriceFormatted}
                      </span>
                      {compareAtFormatted && (
                        <span className="text-xs text-muted-foreground line-through">
                          {compareAtFormatted}
                        </span>
                      )}
                    </div>

                    {item.priceAlert && (
                      <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-900 dark:text-amber-200 animate-in fade-in">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <AlertCircleIcon className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                          <span>
                            <strong className="font-semibold">
                              {t('cart.priceChanged', 'Price updated:')}
                            </strong>{' '}
                            {t('cart.was', 'was')}{' '}
                            <span className="line-through font-medium opacity-75">
                              {formatAmount(item.priceAlert.oldPrice, item.currency)}
                            </span>
                            {' ➔ '}
                            {t('cart.now', 'now')}{' '}
                            <strong className="font-bold text-foreground">
                              {formatAmount(item.priceAlert.newPrice, item.currency)}
                            </strong>
                            {item.priceAlert.difference !== 0 && (
                              <span
                                className={cn(
                                  'ms-2 inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold',
                                  item.priceAlert.difference > 0
                                    ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                                    : 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-300',
                                )}
                              >
                                {item.priceAlert.difference > 0
                                  ? `+${formatAmount(item.priceAlert.difference, item.currency)}`
                                  : `-${formatAmount(Math.abs(item.priceAlert.difference), item.currency)}`}
                              </span>
                            )}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => dismissPriceAlert(item.id)}
                          className="shrink-0 p-1 text-muted-foreground hover:text-foreground rounded transition-colors"
                          aria-label="Dismiss price alert"
                        >
                          <X className="size-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Stepper, Line total & Delete */}
                <div className="flex items-center justify-between sm:justify-end gap-6 pt-3 sm:pt-0 border-t border-border/60 sm:border-0">
                  {/* Quantity Stepper */}
                  <div className="flex items-center rounded-xl border border-border bg-background overflow-hidden">
                    <button
                      onClick={() => updateQuantity(item.id, item.quantity - 1)}
                      className="flex size-8 items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors disabled:opacity-40"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="size-3.5" />
                    </button>
                    <span className="min-w-8 text-center text-xs font-bold text-foreground tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      onClick={() => updateQuantity(item.id, item.quantity + 1)}
                      disabled={
                        item.maxInventory != null &&
                        item.maxInventory >= 0 &&
                        item.quantity >= item.maxInventory
                      }
                      className="flex size-8 items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors disabled:opacity-40"
                      aria-label="Increase quantity"
                    >
                      <PlusIcon className="size-3.5" />
                    </button>
                  </div>

                  {/* Line Total */}
                  <div className="text-end min-w-20">
                    <span className="text-base font-extrabold text-foreground">
                      {lineTotalFormatted}
                    </span>
                  </div>

                  {/* Delete Button */}
                  <button
                    onClick={() => removeItem(item.id)}
                    className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                    aria-label={`Remove ${item.title}`}
                  >
                    <Trash2Icon className="size-4" />
                  </button>
                </div>
              </div>
            )
          })}

          {/* Continue shopping link */}
          <div className="pt-2">
            <Link
              href="/products"
              className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
            >
              <ArrowBack className="size-4" />
              {t('cart.continueShopping') ?? 'Continue Shopping'}
            </Link>
          </div>
        </div>

        {/* Right: Order Summary Sidebar */}
        <div className="lg:col-span-4">
          <div className="sticky top-28 flex flex-col gap-6 rounded-3xl border border-border bg-card p-6 shadow-sm">
            <h2 className="text-lg font-bold text-foreground border-b border-border pb-4">
              {t('cart.orderSummary') ?? 'Order Summary'}
            </h2>

            {/* Calculations */}
            <div className="flex flex-col gap-3 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>{t('cart.subtotal') ?? 'Subtotal'}</span>
                <span className="font-semibold text-foreground">
                  {formatAmount(subtotal, currency)}
                </span>
              </div>

              {totalSavings > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                  <span>{t('cart.savings') ?? 'Total Savings'}</span>
                  <span className="font-bold">-{formatAmount(totalSavings, currency)}</span>
                </div>
              )}

              <div className="flex justify-between text-xs text-muted-foreground/80 pt-1">
                <span>{t('cart.taxNote') ?? 'Taxes and shipping calculated at checkout.'}</span>
              </div>
            </div>

            {/* Total */}
            <div className="flex items-baseline justify-between border-t border-border pt-4">
              <span className="text-base font-bold text-foreground">
                {t('cart.total') ?? 'Total'}
              </span>
              <span className="text-2xl font-black text-primary">
                {formatAmount(subtotal, currency)}
              </span>
            </div>

            {/* Checkout CTA */}
            <div className="flex flex-col gap-3 pt-2">
              {cartComposition.hasConflictingIntervals && (
                <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive font-medium leading-relaxed">
                  {dir === 'rtl'
                    ? 'تحتوي السلة على اشتراكات بدورات فوترة مختلفة (مثلاً شهري وسنوي). يرجى الاحتفاظ بدورة اشتراك واحدة فقط لإتمام الدفع.'
                    : 'Your cart has subscriptions with different billing cycles (e.g. Monthly and Yearly). Please keep one billing cycle per checkout.'}
                </div>
              )}
              {cartComposition.isMixedCart && !cartComposition.hasConflictingIntervals && (
                <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs text-foreground/80 leading-relaxed">
                  {dir === 'rtl'
                    ? 'سلتك تضم اشتراكات ومنتجات عادية: ستدفع دفعة واحدة الآن، وسيتم إصدار طلب منفصل وإيميل مستقل لكل نوع ولن تتكرر المنتجات العادية عند التجديد.'
                    : 'Mixed cart: You will pay once at checkout, and receive 2 separate orders & emails (one for regular products, one for auto-renewing subscriptions).'}
                </div>
              )}
              {hasUnavailableItems && (
                <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive font-medium leading-relaxed">
                  {dir === 'rtl'
                    ? `بعض العناصر في سلتك غير متوفرة أو غير متاحة بعملة ${currency}. يرجى إزالتها للمتابعة.`
                    : `Some items in your cart are out of stock or unavailable in ${currency}. Please remove them to proceed.`}
                </div>
              )}
              <AsaasButton
                onClick={handleProceedToCheckout}
                variant="primary"
                size="large"
                disabled={hasUnavailableItems || cartComposition.hasConflictingIntervals}
                label={t('cart.proceedToCheckout') ?? 'Proceed to Checkout'}
                icon={<ArrowForward className="size-4" aria-hidden />}
                iconPosition="right"
                className="w-full justify-center"
                dir={dir}
              />
              <AsaasButton
                href="/products"
                variant="outline"
                size="medium"
                label={t('cart.continueShopping') ?? 'Continue Shopping'}
                className="w-full justify-center"
                dir={dir}
              />
            </div>

            {/* Trust Badges */}
            <div className="flex flex-col gap-2.5 border-t border-border/80 pt-4 text-xs text-muted-foreground">
              <div className="flex items-center gap-2.5">
                <LockIcon className="size-4 text-primary shrink-0" />
                <span>{t('cart.secureCheckout') ?? 'Secure & encrypted checkout'}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Truck className="size-4 text-primary shrink-0" />
                <span>{t('cart.freeShippingNote') ?? 'Free delivery on eligible orders'}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="size-4 text-primary shrink-0" />
                <span>
                  {t('cart.moneyBackGuarantee') ??
                    (dir === 'rtl'
                      ? 'ضمان استرداد الأموال خلال 30 يوماً'
                      : '30-Day Money-Back Guarantee')}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <ClearCartConfirmDialog
        open={isClearConfirmOpen}
        onOpenChange={setIsClearConfirmOpen}
        itemCount={totalCount}
        onConfirm={clearCart}
      />
    </div>
  )
}

export default CartView
