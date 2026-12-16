'use client'

import React, { useState } from 'react'
import {
  EditableText,
  PaymentMethodTabs,
  cn,
  formatAmount,
  useAsaas,
  useCheckoutFlow,
} from '@bunyaan/asaas/sdk'
import { AsaasButton, AsaasIcon, Badge, Input, Label, Skeleton } from '@bunyaan/asaas/ui'

export interface PlatformCheckoutBlockComponentProps {
  id?: string
  blockId?: string
  pageId?: string
  alternateBgColor?: boolean
  eyebrow?: string | null
  heading?: string | null
  subtitle?: string | null
  returnBookingSlug?: string | null
  confirmationSlug?: string | null
  showPromoCode?: boolean
  showTrustStrip?: boolean
  disableInnerContainer?: boolean
}

function formatBookingWindow(
  startIso: string | undefined,
  endIso: string | undefined,
  locale: string,
): { dateText: string; timeText: string } {
  if (!startIso) return { dateText: '', timeText: '' }
  try {
    const loc = locale === 'ar' ? 'ar-SA' : 'en-US'
    const start = new Date(startIso)
    const dateText = start.toLocaleDateString(loc, {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    })
    const startTime = start.toLocaleTimeString(loc, {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'UTC',
    })
    if (endIso) {
      const endTime = new Date(endIso).toLocaleTimeString(loc, {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'UTC',
      })
      return { dateText, timeText: `${startTime} – ${endTime}` }
    }
    return { dateText, timeText: startTime }
  } catch {
    return { dateText: startIso, timeText: '' }
  }
}

export const PlatformCheckoutBlockComponent: React.FC<PlatformCheckoutBlockComponentProps> = (
  props,
) => {
  const {
    id,
    blockId: rawBlockId,
    pageId = '',
    alternateBgColor = false,
    eyebrow,
    heading,
    subtitle,
    returnBookingSlug,
    confirmationSlug,
    showPromoCode = true,
    showTrustStrip = true,
  } = props

  const blockId = rawBlockId || id || 'platform-checkout'
  const asaas = useAsaas()
  const isAr = asaas.i18n.isRtl
  const dir = asaas.i18n.dir

  const cleanBookingSlug = (returnBookingSlug || 'platform-booking').trim().replace(/^\/+/, '')

  const checkout = useCheckoutFlow({
    returnBookingSlug: cleanBookingSlug,
    confirmationSlug: confirmationSlug || undefined,
    autoRedirectOnEmpty: false,
  })

  const [promoInput, setPromoInput] = useState('')

  const resolvedEyebrow =
    eyebrow ||
    (isAr ? 'دفع آمن · واجهة مخصصة عبر SDK' : 'Express Checkout · Powered by Asaas SDK')
  const resolvedHeading =
    heading || (isAr ? 'إتمام دفع الحجز والطلب' : 'Complete Your Platform Checkout')
  const resolvedSubtitle =
    subtitle ||
    (checkout.isDepositBooking
      ? isAr
        ? 'ادفع قيمة العربون الآن لتثبيت الموعد، ويُدفع الرصيد المتبقي عند الحضور.'
        : 'Pay your deposit now to lock in your slot. The remaining balance is due on arrival.'
      : isAr
        ? 'راجع ملخص الحجز والرسوم ثم اختر وسيلة الدفع المناسبة لك بأمان تام.'
        : 'Review your reservation pass and select a payment gateway to confirm instantly.')

  const bookingWindow = formatBookingWindow(
    checkout.bookingMeta.startTime,
    checkout.bookingMeta.endTime,
    asaas.i18n.locale,
  )

  const formatMoney = (smallestUnitAmount: number) =>
    formatAmount(smallestUnitAmount, checkout.currency, asaas.i18n.locale)

  if (checkout.isHydrating) {
    return (
      <section
        dir={dir}
        data-testid="platform-checkout-block"
        className={cn('w-full py-12 sm:py-16', asaas.theme.sectionBg(alternateBgColor))}
      >
        <div className="container mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <Skeleton className="h-12 w-2/3 rounded-2xl" />
            <Skeleton className="h-44 w-full rounded-3xl" />
            <Skeleton className="h-64 w-full rounded-3xl" />
          </div>
          <div className="lg:col-span-5">
            <Skeleton className="h-96 w-full rounded-3xl" />
          </div>
        </div>
      </section>
    )
  }

  // Empty state (also keeps inline-editable copy accessible if Frontend Editor is active)
  if (!checkout.hasItems) {
    return (
      <section
        dir={dir}
        data-testid="platform-checkout-block"
        className={cn('w-full py-16 sm:py-20', asaas.theme.sectionBg(alternateBgColor))}
      >
        <div className="container mx-auto max-w-2xl px-4 sm:px-6">
          <div
            data-testid="platform-checkout-empty"
            className={cn('rounded-3xl p-8 sm:p-10 text-center shadow-sm space-y-6', asaas.theme.tokens.card)}
          >
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <AsaasIcon name="ShoppingBag" className="h-8 w-8" />
            </div>

            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-0.5 text-xs font-semibold text-primary">
                <EditableText
                  {...asaas.editor.editableProps(pageId, blockId, 'eyebrow')}
                  value={resolvedEyebrow}
                  as="span"
                />
              </div>

              <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
                {asaas.editor.isActive ? (
                  <EditableText
                    {...asaas.editor.editableProps(pageId, blockId, 'heading')}
                    value={resolvedHeading}
                    as="span"
                  />
                ) : isAr ? (
                  'لا توجد جلسة دفع نشطة حالياً'
                ) : (
                  'Your Platform Checkout is Empty'
                )}
              </h1>

              <p className="text-sm text-muted-foreground leading-relaxed">
                {asaas.editor.isActive ? (
                  <EditableText
                    {...asaas.editor.editableProps(pageId, blockId, 'subtitle')}
                    value={resolvedSubtitle}
                    as="span"
                    multiline
                  />
                ) : isAr ? (
                  'ابدأ باختيار موعد من صفحة حجز المنصة أو راجع سلة المشتريات للمتابعة.'
                ) : (
                  'Start by selecting a service in Platform Booking or review items in your shopping cart.'
                )}
              </p>
            </div>

            <div className="flex flex-col justify-center gap-3 sm:flex-row">
              <AsaasButton
                href={`/${cleanBookingSlug}`}
                variant="primary"
                size="medium"
                icon={<AsaasIcon name="CalendarCheck" className="h-4 w-4" />}
                label={isAr ? 'الانتقال إلى حجز المنصة' : 'Go to Platform Booking'}
              />
              <AsaasButton
                href={asaas.routing.urls.cart}
                variant="outline"
                size="medium"
                icon={<AsaasIcon name="ShoppingCart" className="h-4 w-4" />}
                label={isAr ? 'عرض السلة' : 'View Shopping Cart'}
              />
            </div>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section
      dir={dir}
      data-testid="platform-checkout-block"
      className={cn('w-full py-10 sm:py-14 lg:py-16', asaas.theme.sectionBg(alternateBgColor))}
    >
      <div className="container mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Top Action Navigation & Slot Lock Indicator */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            data-testid="pc-back-button"
            onClick={() => {
              void checkout.cancelAndReturnToBooking()
            }}
            className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
          >
            <AsaasIcon name="ArrowLeft" className="h-4 w-4 rtl:rotate-180" />
            <span>
              {checkout.isBookingCheckout
                ? isAr
                  ? 'العودة وتغيير الموعد'
                  : 'Back to Platform Booking'
                : isAr
                  ? 'العودة إلى السلة'
                  : 'Back to Cart'}
            </span>
          </button>

          {checkout.isBookingCheckout && (
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3.5 py-1 text-xs font-semibold text-primary">
              <AsaasIcon name="ShieldCheck" className="h-3.5 w-3.5" />
              <span>
                {isAr ? 'الموعد محجوز مؤقتاً لإتمام الدفع' : 'Appointment Slot Temporarily Held'}
              </span>
            </div>
          )}
        </div>

        {/* Two-Column Checkout Grid */}
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          {/* LEFT TERMINAL (7 cols): Contact Verification + Payment Gateways */}
          <div className="space-y-6 lg:col-span-7">
            <header className="space-y-2.5">
              <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                <AsaasIcon name="CreditCard" className="h-3.5 w-3.5" />
                <EditableText
                  {...asaas.editor.editableProps(pageId, blockId, 'eyebrow')}
                  value={resolvedEyebrow}
                  as="span"
                />
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl lg:text-4xl">
                <EditableText
                  {...asaas.editor.editableProps(pageId, blockId, 'heading')}
                  value={resolvedHeading}
                  as="span"
                />
              </h1>

              <p className="text-sm text-muted-foreground leading-relaxed">
                <EditableText
                  {...asaas.editor.editableProps(pageId, blockId, 'subtitle')}
                  value={resolvedSubtitle}
                  as="span"
                  multiline
                />
              </p>
            </header>

            {/* Attendee / Receipt Email Card */}
            <div className={cn('rounded-3xl p-5 sm:p-6 shadow-xs space-y-4', asaas.theme.tokens.card)}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-foreground">
                  {isAr ? 'بيانات استلام التأكيد والإيصال' : 'Confirmation & Receipt Details'}
                </h2>
                {asaas.auth.isAuthenticated && (
                  <Badge variant="secondary">
                    {isAr ? 'عضو مسجّل' : 'Signed In'}
                  </Badge>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="platform-checkout-name">
                    {isAr ? 'الاسم الكامل' : 'Full Name'}
                  </Label>
                  <Input
                    id="platform-checkout-name"
                    type="text"
                    value={checkout.customerName}
                    onChange={(e) => checkout.setCustomerName(e.target.value)}
                    placeholder={isAr ? 'الاسم الكامل' : 'Jane Doe'}
                    className="h-10 rounded-xl"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="platform-checkout-email">
                    {isAr ? 'البريد الإلكتروني' : 'Email Address'}{' '}
                    <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="platform-checkout-email"
                    type="email"
                    required
                    value={checkout.customerEmail}
                    onChange={(e) => checkout.setCustomerEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="h-10 rounded-xl"
                  />
                </div>
              </div>
            </div>

            {checkout.error && (
              <div
                role="alert"
                className={cn(
                  'flex items-start gap-2.5 rounded-2xl p-4 text-sm',
                  asaas.theme.tokens.badgeDestructive,
                )}
              >
                <AsaasIcon name="CircleAlert" className="h-5 w-5 shrink-0 mt-0.5" />
                <span>{checkout.error}</span>
              </div>
            )}

            {/* Gateway Payment Panel */}
            <div className={cn('rounded-3xl p-5 sm:p-6 shadow-xs space-y-4', asaas.theme.tokens.card)}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-foreground">
                  {isAr ? 'اختر وسيلة الدفع' : 'Payment Method'}
                </h2>
                <span className="text-xs font-semibold text-primary">
                  {formatMoney(checkout.totalAmount)}
                </span>
              </div>

              {checkout.totalAmount > 0 ? (
                <PaymentMethodTabs
                  adapters={checkout.adapters}
                  amount={checkout.totalAmount}
                  currency={checkout.currency.toLowerCase()}
                  label={checkout.label}
                  metadata={checkout.metadata}
                  isSubscription={checkout.checkoutData?.isSubscription}
                  subscriptionInterval={checkout.checkoutData?.subscriptionInterval}
                  onSuccess={checkout.handlePaymentSuccess}
                  onError={checkout.handlePaymentError}
                  onBeforePay={checkout.handleBeforePay}
                  onTabChange={checkout.setActiveAdapterId}
                  stripeGeoBlocked={checkout.stripeGeoBlocked}
                  stripeGeoCountry={checkout.stripeGeoCountry}
                />
              ) : (
                <div className="rounded-2xl border border-border bg-background p-5 space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-foreground">
                        {isAr ? 'الطلب مغطى بالكامل — 0.00' : 'Covered in Full — Free Settlement'}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {isAr
                          ? 'لا يلزم دفع مبلغ إضافي لإتمام هذا التأكيد.'
                          : 'No payment charge is required to finalize your confirmation.'}
                      </p>
                    </div>
                    <Badge variant="default">{isAr ? 'مجاني' : 'FREE'}</Badge>
                  </div>

                  <AsaasButton
                    type="button"
                    variant="primary"
                    size="large"
                    loading={checkout.isSubmittingFreeOrder}
                    disabled={checkout.isSubmittingFreeOrder}
                    onClick={() => {
                      void checkout.completeFreeOrder()
                    }}
                    className="w-full justify-center rounded-2xl"
                    label={
                      checkout.isSubmittingFreeOrder
                        ? isAr
                          ? 'جاري التأكيد...'
                          : 'Finalizing...'
                        : isAr
                          ? 'تأكيد وإتمام الحجز الآن'
                          : 'Complete Confirmation Now'
                    }
                  />
                </div>
              )}
            </div>

            {showTrustStrip !== false && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {[
                  {
                    icon: 'Lock',
                    title: isAr ? 'دفع مشفر وآمن' : 'Encrypted Payments',
                    desc: isAr ? 'حماية كاملة لمعاملاتك' : 'Verified gateway tokenization',
                  },
                  {
                    icon: 'Clock',
                    title: isAr ? 'حماية الموعد' : 'Protected Hold',
                    desc: isAr ? 'موعدك محفوظ أثناء الدفع' : 'Slot locked exclusively for you',
                  },
                  {
                    icon: 'CircleCheck',
                    title: isAr ? 'تأكيد فوري' : 'Instant Receipt',
                    desc: isAr ? 'إشعار مباشر فور الإتمام' : 'Email & portal booking pass',
                  },
                ].map((item) => (
                  <div
                    key={item.icon}
                    className={cn('rounded-2xl p-3.5 flex items-start gap-3', asaas.theme.tokens.card)}
                  >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <AsaasIcon name={item.icon} className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-foreground">{item.title}</p>
                      <p className="text-[11px] text-muted-foreground leading-snug">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* RIGHT COLUMN (5 cols): Sticky Reservation Pass & Order Totals */}
          <aside className="lg:col-span-5 lg:sticky lg:top-24">
            <div className="overflow-hidden rounded-3xl border border-border bg-card text-card-foreground shadow-sm">
              <div className="border-b border-border bg-primary/5 px-6 py-5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                    {checkout.isBookingCheckout
                      ? isAr
                        ? 'ملخص الموعد'
                        : 'Reservation Summary'
                      : isAr
                        ? 'ملخص الطلب'
                        : 'Order Summary'}
                  </p>
                  <h2 className="mt-0.5 text-lg font-bold text-foreground">
                    {checkout.isBookingCheckout
                      ? checkout.bookingMeta.serviceName || checkout.label
                      : `${checkout.cartItems.length} ${isAr ? 'عناصر' : 'Items'}`}
                  </h2>
                </div>

                {checkout.isDepositBooking && (
                  <Badge variant="secondary">
                    {isAr ? 'دفع عربون' : 'Deposit'}
                  </Badge>
                )}
              </div>

              <div className="p-6 space-y-5">
                {/* Booking Details Pass OR Cart Items */}
                {checkout.isBookingCheckout ? (
                  <dl className="space-y-3 text-sm">
                    {checkout.bookingMeta.resourceName && (
                      <div className="flex items-center justify-between gap-3">
                        <dt className="flex items-center gap-2 text-muted-foreground">
                          <AsaasIcon name="User" className="h-4 w-4 shrink-0" />
                          <span>{isAr ? 'المختص' : 'Specialist'}</span>
                        </dt>
                        <dd className="font-semibold text-foreground text-end">
                          {checkout.bookingMeta.resourceName}
                        </dd>
                      </div>
                    )}

                    {bookingWindow.dateText && (
                      <div className="flex items-center justify-between gap-3">
                        <dt className="flex items-center gap-2 text-muted-foreground">
                          <AsaasIcon name="Calendar" className="h-4 w-4 shrink-0" />
                          <span>{isAr ? 'التاريخ' : 'Date'}</span>
                        </dt>
                        <dd className="font-semibold text-foreground text-end">
                          {bookingWindow.dateText}
                        </dd>
                      </div>
                    )}

                    {bookingWindow.timeText && (
                      <div className="flex items-center justify-between gap-3">
                        <dt className="flex items-center gap-2 text-muted-foreground">
                          <AsaasIcon name="Clock" className="h-4 w-4 shrink-0" />
                          <span>{isAr ? 'الوقت' : 'Time Window'}</span>
                        </dt>
                        <dd className="font-semibold text-foreground text-end">
                          {bookingWindow.timeText}
                        </dd>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-3">
                      <dt className="flex items-center gap-2 text-muted-foreground">
                        <AsaasIcon name="Users" className="h-4 w-4 shrink-0" />
                        <span>{isAr ? 'عدد الضيوف' : 'Guests'}</span>
                      </dt>
                      <dd className="font-semibold text-foreground text-end">
                        {checkout.bookingMeta.guestsCount}
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <ul className="divide-y divide-border/70">
                    {checkout.cartItems.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-3 py-2.5 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-foreground">{item.title}</p>
                          {item.variantTitle && (
                            <p className="text-xs text-muted-foreground">{item.variantTitle}</p>
                          )}
                        </div>
                        <span className="shrink-0 font-semibold text-foreground">
                          {formatMoney(item.price)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                {/* Promo Code / Gift Voucher Box */}
                {showPromoCode !== false && (
                  <div className="border-t border-border pt-4 space-y-2.5">
                    <Label htmlFor="pc-promo-input" className="text-xs text-muted-foreground">
                      {isAr ? 'كود خصم أو بطاقة إهداء' : 'Promo Code or Gift Card'}
                    </Label>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault()
                        if (promoInput.trim()) {
                          void checkout.applyPromoCode(promoInput).then((res) => {
                            if (res.success) setPromoInput('')
                          })
                        }
                      }}
                      className="flex gap-2"
                    >
                      <Input
                        id="pc-promo-input"
                        type="text"
                        value={promoInput}
                        onChange={(e) => setPromoInput(e.target.value)}
                        placeholder={isAr ? 'أدخل الرمز...' : 'Enter code...'}
                        className="h-9 rounded-xl text-xs"
                      />
                      <AsaasButton
                        type="submit"
                        variant="outline"
                        size="small"
                        disabled={!promoInput.trim() || checkout.validatingPromo}
                        loading={checkout.validatingPromo}
                        label={isAr ? 'تطبيق' : 'Apply'}
                      />
                    </form>

                    {checkout.promoError && (
                      <p className="text-xs text-destructive">{checkout.promoError}</p>
                    )}

                    {(checkout.appliedCoupon || checkout.appliedVoucher) && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {checkout.appliedCoupon && (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
                            <AsaasIcon name="Tag" className="h-3 w-3" />
                            <span>{checkout.appliedCoupon.code}</span>
                            <button
                              type="button"
                              aria-label="Remove coupon"
                              onClick={() => checkout.removeCoupon?.()}
                              className="cursor-pointer hover:text-foreground"
                            >
                              <AsaasIcon name="X" className="h-3 w-3" />
                            </button>
                          </span>
                        )}
                        {checkout.appliedVoucher && (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
                            <AsaasIcon name="Gift" className="h-3 w-3" />
                            <span>{checkout.appliedVoucher.code}</span>
                            <button
                              type="button"
                              aria-label="Remove voucher"
                              onClick={() => checkout.removeVoucher?.()}
                              className="cursor-pointer hover:text-foreground"
                            >
                              <AsaasIcon name="X" className="h-3 w-3" />
                            </button>
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Totals Ledger */}
                <div className="border-t border-dashed border-border pt-4 space-y-2.5 text-sm">
                  {checkout.isBookingCheckout &&
                    checkout.bookingMeta.fullPriceSmallest > 0 && (
                      <div className="flex items-center justify-between text-muted-foreground">
                        <span>{isAr ? 'إجمالي قيمة الخدمة' : 'Full Service Value'}</span>
                        <span>{formatMoney(checkout.bookingMeta.fullPriceSmallest)}</span>
                      </div>
                    )}

                  <div className="flex items-center justify-between text-muted-foreground">
                    <span>
                      {checkout.isDepositBooking
                        ? isAr
                          ? 'مبلغ العربون'
                          : 'Deposit Subtotal'
                        : isAr
                          ? 'المجموع الفرعي'
                          : 'Subtotal'}
                    </span>
                    <span>{formatMoney(checkout.subtotal)}</span>
                  </div>

                  {checkout.discountAmount > 0 && (
                    <div className="flex items-center justify-between text-primary font-medium">
                      <span>{isAr ? 'خصم الكوبون' : 'Coupon Discount'}</span>
                      <span>−{formatMoney(checkout.discountAmount)}</span>
                    </div>
                  )}

                  {checkout.voucherDiscountAmount > 0 && (
                    <div className="flex items-center justify-between text-primary font-medium">
                      <span>{isAr ? 'خصم بطاقة الإهداء' : 'Gift Voucher'}</span>
                      <span>−{formatMoney(checkout.voucherDiscountAmount)}</span>
                    </div>
                  )}

                  {checkout.taxBreakdown.map((tax) => (
                    <div
                      key={tax.id}
                      className="flex items-center justify-between text-muted-foreground"
                    >
                      <span>
                        {tax.label} ({tax.percent}%)
                      </span>
                      <span>{formatMoney(tax.amount)}</span>
                    </div>
                  ))}

                  <div className="flex items-center justify-between border-t border-border pt-3">
                    <span className="text-base font-bold text-foreground">
                      {isAr ? 'المبلغ المستحق الآن' : 'Total Due Now'}
                    </span>
                    <span
                      data-testid="pc-total-due-now"
                      className="text-xl font-extrabold text-primary"
                    >
                      {formatMoney(checkout.totalAmount)}
                    </span>
                  </div>

                  {checkout.isDepositBooking &&
                    checkout.bookingMeta.remainingBalanceSmallest > 0 && (
                      <div className="flex items-center justify-between rounded-xl bg-surface px-3 py-2 text-xs text-muted-foreground">
                        <span>{isAr ? 'المتبقي يُدفع عند الحضور' : 'Remaining Due on Arrival'}</span>
                        <span
                          data-testid="pc-remaining-balance"
                          className="font-semibold text-foreground"
                        >
                          {formatMoney(checkout.bookingMeta.remainingBalanceSmallest)}
                        </span>
                      </div>
                    )}
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  )
}

export default PlatformCheckoutBlockComponent
