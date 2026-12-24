'use client'

import React, { useMemo, useState } from 'react'
import {
  EditableText,
  cn,
  getMediaUrl,
  useAsaas,
  useBookingFlow,
  type ResourceOption,
  type ServiceOption,
} from '@bunyaan/asaas/sdk'
import {
  AsaasButton,
  AsaasIcon,
  Badge,
  Calendar,
  Input,
  Label,
  Skeleton,
  Textarea,
} from '@bunyaan/asaas/ui'

export interface PlatformBookingBlockComponentProps {
  id?: string
  blockId?: string
  pageId?: string
  alternateBgColor?: boolean
  eyebrow?: string | null
  heading?: string | null
  subtitle?: string | null
  defaultService?: ServiceOption | string | number | null
  allowResourceSelection?: boolean
  showSearchFilter?: boolean
  checkoutSlug?: string | null
  confirmationSlug?: string | null
  preloadedServices?: ServiceOption[]
  preloadedResources?: ResourceOption[]
  disableInnerContainer?: boolean
}

function toYmd(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function resolveMediaThumbUrl(media: unknown): string {
  if (!media) return ''
  if (typeof media === 'string') return getMediaUrl(media)
  if (typeof media === 'object') {
    const rec = media as Record<string, any>
    const rawUrl = rec.sizes?.thumbnail?.url || rec.thumbnailURL || rec.url
    if (typeof rawUrl === 'string' && rawUrl) {
      return getMediaUrl(rawUrl, rec.updatedAt || null)
    }
  }
  return ''
}

function formatUtcDate(date: Date, locale: string): string {
  return date.toLocaleDateString(locale === 'ar' ? 'ar-SA' : 'en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export const PlatformBookingBlockComponent: React.FC<PlatformBookingBlockComponentProps> = (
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
    defaultService,
    allowResourceSelection = true,
    showSearchFilter = true,
    checkoutSlug,
    confirmationSlug,
    preloadedServices,
    preloadedResources,
  } = props

  const blockId = rawBlockId || id || 'platform-booking'
  const asaas = useAsaas()
  const isAr = asaas.i18n.isRtl
  const dir = asaas.i18n.dir

  const initialServiceObj =
    defaultService && typeof defaultService === 'object' ? (defaultService as ServiceOption) : null

  const resolvedCheckoutSlug = (checkoutSlug || 'platform-checkout').trim().replace(/^\/+/, '')

  const booking = useBookingFlow({
    initialService: initialServiceObj,
    allowResourceSelection: allowResourceSelection !== false,
    allServices: preloadedServices,
    allResources: preloadedResources,
    checkoutSlug: resolvedCheckoutSlug,
    confirmationSlug: confirmationSlug || undefined,
    signInCallbackUrl: '/platform-booking',
  })

  const [serviceQuery, setServiceQuery] = useState('')
  const [showFullCalendar, setShowFullCalendar] = useState(false)

  // Quick 7-day availability strip anchored at UTC today
  const quickDates = useMemo(() => {
    const base = new Date()
    const list: Date[] = []
    for (let i = 0; i < 7; i++) {
      const candidate = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i)
      list.push(candidate)
    }
    return list
  }, [])

  const filteredServices = useMemo(() => {
    const q = serviceQuery.trim().toLowerCase()
    if (!q) return booking.services
    return booking.services.filter((svc) => {
      const name = asaas.i18n.localizeText(svc.name).toLowerCase()
      const desc = asaas.i18n.localizeText((svc as any).description).toLowerCase()
      return name.includes(q) || desc.includes(q)
    })
  }, [booking.services, serviceQuery, asaas.i18n])

  const hasValidContact =
    Boolean(booking.customerInfo.name.trim()) && booking.customerInfo.email.includes('@')

  const isServiceDone = Boolean(booking.selectedService && booking.pricing.currencyAvailable)
  const isSpecialistDone = allowResourceSelection === false || Boolean(booking.selectedService)
  const isScheduleDone = Boolean(booking.selectedDate && booking.selectedTime)
  const isDetailsDone = !booking.guestBookingDisabled && hasValidContact

  const canSubmitReservation = isServiceDone && isScheduleDone && isDetailsDone

  const railSteps = useMemo(() => {
    const list = [
      {
        id: 'service',
        index: '01',
        label: isAr ? 'الخدمة' : 'Experience',
        done: isServiceDone,
        href: '#pb-section-service',
      },
    ]
    if (allowResourceSelection !== false) {
      list.push({
        id: 'specialist',
        index: '02',
        label: isAr ? 'المختص' : 'Specialist',
        done: isSpecialistDone,
        href: '#pb-section-specialist',
      })
    }
    list.push(
      {
        id: 'schedule',
        index: allowResourceSelection !== false ? '03' : '02',
        label: isAr ? 'الموعد' : 'Schedule',
        done: isScheduleDone,
        href: '#pb-section-schedule',
      },
      {
        id: 'details',
        index: allowResourceSelection !== false ? '04' : '03',
        label: isAr ? 'بياناتك' : 'Details',
        done: isDetailsDone,
        href: '#pb-section-details',
      },
    )
    return list
  }, [allowResourceSelection, isAr, isServiceDone, isSpecialistDone, isScheduleDone, isDetailsDone])

  const resolvedEyebrow =
    eyebrow ||
    (isAr ? 'حجز فوري عبر حزمة SDK' : 'Concierge Studio · Powered by Asaas SDK')
  const resolvedHeading =
    heading || (isAr ? 'صمّم موعدك بالطريقة التي تناسبك' : 'Reserve Your Studio Session')
  const resolvedSubtitle =
    subtitle ||
    (isAr
      ? 'اختر الخدمة والوقت المناسبين مع تحديث فوري للأسعار والتوفر، ثم أكمل الحجز عبر صفحة الدفع المخصصة.'
      : 'Pick a service, specialist, and open slot on the left while watching your live pricing pass update in real time.')

  const selectedServiceTitle = booking.selectedService
    ? asaas.i18n.localizeText(booking.selectedService.name)
    : null
  const selectedResourceTitle = booking.selectedResource
    ? asaas.i18n.localizeText(booking.selectedResource.name)
    : isAr
      ? 'أي مختص متاح'
      : 'Any Available Specialist'

  const ctaLabel = booking.submitting
    ? isAr
      ? 'جاري تأكيد الحجز...'
      : 'Confirming Reservation...'
    : booking.pricing.requiresOnlineCheckout
      ? isAr
        ? 'المتابعة إلى دفع المنصة'
        : 'Continue to Platform Checkout'
      : isAr
        ? 'تأكيد الموعد فوراً'
        : 'Confirm Session Instantly'

  const amountDueNowLabel = !booking.selectedService
    ? '—'
    : !booking.pricing.currencyAvailable
      ? isAr
        ? 'غير متاح بالعملة'
        : 'Currency N/A'
      : booking.pricing.isFree
        ? isAr
          ? 'مجاني'
          : 'Free'
        : booking.pricing.isPayOnArrival
          ? isAr
            ? 'الدفع عند الحضور'
            : 'Pay on Arrival'
          : booking.pricing.isDeposit
            ? asaas.currency.format(booking.pricing.depositAmountSmallest, {
                isSmallestUnit: true,
              })
            : asaas.currency.format(booking.pricing.fullPriceSmallest, {
                isSmallestUnit: true,
              })

  return (
    <section
      dir={dir}
      data-testid="platform-booking-block"
      className={cn(
        'w-full py-12 sm:py-16 lg:py-20 pb-28 lg:pb-20 transition-colors',
        asaas.theme.sectionBg(alternateBgColor),
      )}
    >
      <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
        {/* ── Editorial Header & Jump Progress Rail ─────────────────────────── */}
        <header className="flex flex-col gap-6 border-b border-border pb-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3.5 py-1 text-xs font-semibold text-primary">
              <AsaasIcon name="Sparkles" className="h-3.5 w-3.5 shrink-0" />
              <EditableText
                {...asaas.editor.editableProps(pageId, blockId, 'eyebrow')}
                value={resolvedEyebrow}
                as="span"
                placeholder={isAr ? 'الشارة' : 'Eyebrow'}
              />
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
              <EditableText
                {...asaas.editor.editableProps(pageId, blockId, 'heading')}
                value={resolvedHeading}
                as="span"
                placeholder={isAr ? 'العنوان' : 'Heading'}
              />
            </h1>

            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              <EditableText
                {...asaas.editor.editableProps(pageId, blockId, 'subtitle')}
                value={resolvedSubtitle}
                as="span"
                multiline
                placeholder={isAr ? 'الوصف' : 'Subtitle'}
              />
            </p>
          </div>

          {/* Live Currency + Interactive Section Progress Rail */}
          <div className="flex flex-col items-start gap-3 lg:items-end">
            <div className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-medium text-card-foreground shadow-xs">
              <AsaasIcon name="Globe" className="h-3.5 w-3.5 text-primary" />
              <span className="text-muted-foreground">{isAr ? 'العملة:' : 'Currency:'}</span>
              <span className="font-semibold text-foreground">{asaas.currency.code}</span>
            </div>

            <nav
              aria-label={isAr ? 'مراحل الحجز' : 'Booking sections'}
              data-testid="platform-booking-rail"
              className="flex flex-wrap items-center gap-2"
            >
              {railSteps.map((step) => (
                <a
                  key={step.id}
                  href={step.href}
                  data-rail-step={step.id}
                  className={cn(
                    'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                    step.done
                      ? 'border-primary/40 bg-primary/10 text-primary'
                      : 'border-border bg-card text-muted-foreground hover:text-foreground',
                  )}
                >
                  <span className="font-mono text-[11px] opacity-80">{step.index}</span>
                  <span>{step.label}</span>
                  {step.done && <AsaasIcon name="CircleCheck" className="h-3.5 w-3.5 text-primary" />}
                </a>
              ))}
            </nav>
          </div>
        </header>

        {/* ── Split-Pane Concierge Workbench ────────────────────────────────── */}
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          {/* LEFT WORKSPACE (7 cols): Interactive Configuration Panels */}
          <div className="space-y-6 lg:col-span-7">
            {/* Panel 1: Service Catalog Matrix */}
            <section
              id="pb-section-service"
              className={cn('rounded-3xl p-5 sm:p-6 shadow-xs space-y-5', asaas.theme.tokens.card)}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                    01 · {isAr ? 'اختر الخدمة' : 'Select Experience'}
                  </span>
                  <h2 className="text-lg font-bold text-foreground sm:text-xl">
                    {isAr ? 'الخدمات المتاحة للحجز' : 'Available Services'}
                  </h2>
                </div>

                {showSearchFilter && booking.services.length > 3 && (
                  <div className="relative w-full sm:w-64">
                    <AsaasIcon
                      name="Search"
                      className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                      type="search"
                      value={serviceQuery}
                      onChange={(e) => setServiceQuery(e.target.value)}
                      placeholder={isAr ? 'ابحث عن خدمة...' : 'Filter services...'}
                      className="ps-9 h-9 rounded-xl"
                      aria-label={isAr ? 'البحث في الخدمات' : 'Filter services'}
                    />
                  </div>
                )}
              </div>

              {booking.loadingCatalog ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {[0, 1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-36 w-full rounded-2xl" />
                  ))}
                </div>
              ) : filteredServices.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-background/60 p-8 text-center">
                  <p className="text-sm text-muted-foreground">
                    {isAr
                      ? 'لا توجد خدمات متاحة مطابقة لبحثك.'
                      : 'No services match your current filter.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {filteredServices.map((service) => {
                    const isSelected =
                      booking.selectedService &&
                      String(booking.selectedService.id) === String(service.id)
                    const title = asaas.i18n.localizeText(service.name)
                    const desc = asaas.i18n.localizeText((service as any).description)
                    const thumbUrl = resolveMediaThumbUrl((service as any).image)
                    const svcPricing = asaas.api.bookings.computePricing(service, {
                      currency: asaas.currency.code,
                      resolvePrice: (item, opts) => asaas.currency.resolve(item, opts),
                    })

                    const modeTag = svcPricing.isFree
                      ? isAr
                        ? 'مجاني'
                        : 'Free'
                      : svcPricing.isPayOnArrival
                        ? isAr
                          ? 'الدفع عند الحضور'
                          : 'Pay on Arrival'
                        : svcPricing.isDeposit
                          ? isAr
                            ? 'يتطلب عربون'
                            : 'Deposit'
                          : isAr
                            ? 'دفع كامل'
                            : 'Upfront'

                    return (
                      <button
                        key={String(service.id)}
                        type="button"
                        data-testid={`pb-service-card-${service.id}`}
                        aria-pressed={Boolean(isSelected)}
                        onClick={() => booking.selectService(service)}
                        className={cn(
                          'group flex flex-col justify-between rounded-2xl border p-4 text-start transition-all cursor-pointer',
                          isSelected
                            ? 'border-primary bg-primary/5 ring-2 ring-primary shadow-sm'
                            : 'border-border bg-background hover:border-primary/40 hover:bg-surface',
                        )}
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              {thumbUrl ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={thumbUrl}
                                  alt={title}
                                  className="h-11 w-11 shrink-0 rounded-xl border border-border object-cover"
                                />
                              ) : (
                                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                  <AsaasIcon name="CalendarCheck" className="h-5 w-5" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <h3 className="truncate text-sm font-bold text-foreground">
                                  {title}
                                </h3>
                                <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                                  <AsaasIcon name="Clock" className="h-3.5 w-3.5" />
                                  <span>
                                    {service.duration || 60} {isAr ? 'دقيقة' : 'min'}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {isSelected && (
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                <AsaasIcon name="Check" className="h-3.5 w-3.5" />
                              </span>
                            )}
                          </div>

                          {desc && (
                            <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                              {desc}
                            </p>
                          )}
                        </div>

                        <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/70 pt-3">
                          <Badge variant={svcPricing.isDeposit ? 'secondary' : 'outline'}>
                            {modeTag}
                          </Badge>

                          <span className="text-sm font-bold text-foreground">
                            {!svcPricing.currencyAvailable
                              ? isAr
                                ? 'غير متاح'
                                : 'N/A'
                              : svcPricing.isFree
                                ? isAr
                                  ? 'مجاني'
                                  : 'Free'
                                : asaas.currency.format(svcPricing.fullPriceSmallest, {
                                    isSmallestUnit: true,
                                  })}
                          </span>
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
            </section>

            {/* Panel 2: Specialist / Resource Chips (Hidden cleanly when allowResourceSelection === false) */}
            {allowResourceSelection !== false && (
              <section
                id="pb-section-specialist"
                data-testid="pb-specialist-section"
                className={cn(
                  'rounded-3xl p-5 sm:p-6 shadow-xs space-y-4 transition-opacity',
                  asaas.theme.tokens.card,
                  !booking.selectedService && 'opacity-70',
                )}
              >
                <div className="space-y-1">
                  <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                    02 · {isAr ? 'المختص المفضل' : 'Preferred Specialist'}
                  </span>
                  <h2 className="text-lg font-bold text-foreground sm:text-xl">
                    {isAr ? 'اختر المختص أو اترك الاختيار تلقائياً' : 'Choose a Specialist or Auto-Assign'}
                  </h2>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    disabled={!booking.selectedService}
                    onClick={() => booking.selectResource(null)}
                    className={cn(
                      'inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-semibold transition-all cursor-pointer disabled:cursor-not-allowed',
                      !booking.selectedResource
                        ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                        : 'border-border bg-background text-foreground hover:border-primary/40',
                    )}
                  >
                    <AsaasIcon name="Users" className="h-4 w-4" />
                    <span>{isAr ? 'أي مختص متاح (أسرع موعد)' : 'Any Available (Fastest)'}</span>
                  </button>

                  {booking.availableResources.map((res) => {
                    const isSelected =
                      booking.selectedResource &&
                      String(booking.selectedResource.id) === String(res.id)
                    const name = asaas.i18n.localizeText(res.name)
                    const avatar = resolveMediaThumbUrl((res as any).avatar || (res as any).image)

                    return (
                      <button
                        key={String(res.id)}
                        type="button"
                        disabled={!booking.selectedService}
                        data-testid={`pb-resource-chip-${res.id}`}
                        onClick={() => booking.selectResource(res)}
                        className={cn(
                          'inline-flex items-center gap-2.5 rounded-2xl border px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer disabled:cursor-not-allowed',
                          isSelected
                            ? 'border-primary bg-primary/10 text-primary ring-2 ring-primary'
                            : 'border-border bg-background text-foreground hover:border-primary/40',
                        )}
                      >
                        {avatar ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={avatar}
                            alt={name}
                            className="h-6 w-6 rounded-full object-cover border border-border"
                          />
                        ) : (
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/15 text-[11px] font-bold text-primary">
                            {name.slice(0, 1).toUpperCase()}
                          </span>
                        )}
                        <span>{name}</span>
                      </button>
                    )
                  })}
                </div>
              </section>
            )}

            {/* Panel 3: Quick 7-Day Date Strip + Calendar + Time Periods */}
            <section
              id="pb-section-schedule"
              className={cn('rounded-3xl p-5 sm:p-6 shadow-xs space-y-5', asaas.theme.tokens.card)}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                    {allowResourceSelection !== false ? '03' : '02'} ·{' '}
                    {isAr ? 'اليوم والوقت' : 'Date & Time Window'}
                  </span>
                  <h2 className="text-lg font-bold text-foreground sm:text-xl">
                    {isAr ? 'حدد الموعد المناسب لك' : 'Pick a Day & Time Slot'}
                  </h2>
                </div>

                {booking.selectedService && (
                  <AsaasButton
                    type="button"
                    variant="outline"
                    size="small"
                    icon={<AsaasIcon name="Calendar" className="h-3.5 w-3.5" />}
                    onClick={() => setShowFullCalendar((v) => !v)}
                    label={
                      showFullCalendar
                        ? isAr
                          ? 'إخفاء التقويم الكامل'
                          : 'Hide Full Calendar'
                        : isAr
                          ? 'فتح التقويم الكامل'
                          : 'Full Month Calendar'
                    }
                  />
                )}
              </div>

              {!booking.selectedService ? (
                <div className="rounded-2xl border border-dashed border-border bg-background/60 p-6 text-center text-sm text-muted-foreground">
                  {isAr
                    ? 'اختر خدمة من القسم الأول لعرض الأيام والأوقات المتاحة.'
                    : 'Select an experience above to unlock real-time dates and time slots.'}
                </div>
              ) : (
                <div className="space-y-5">
                  {/* 7-Day Quick Strip */}
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                    {quickDates.map((d) => {
                      const ymd = toYmd(d)
                      const isDayAvailable =
                        !booking.monthAvailability ||
                        booking.monthAvailability[ymd]?.available !== false
                      const isSelected =
                        booking.selectedDate && toYmd(booking.selectedDate) === ymd
                      const weekday = d.toLocaleDateString(isAr ? 'ar-SA' : 'en-US', {
                        weekday: 'short',
                      })
                      const dayNum = d.getDate()

                      return (
                        <button
                          key={ymd}
                          type="button"
                          disabled={!isDayAvailable}
                          data-testid={`pb-quick-date-${ymd}`}
                          onClick={() => {
                            booking.setSelectedDate(d)
                            booking.setSelectedTime(null)
                          }}
                          className={cn(
                            'flex flex-col items-center justify-center rounded-2xl border py-2.5 px-2 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed',
                            isSelected
                              ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                              : 'border-border bg-background text-foreground hover:border-primary/40',
                          )}
                        >
                          <span className="text-[11px] font-medium opacity-80">{weekday}</span>
                          <span className="mt-0.5 text-base font-bold">{dayNum}</span>
                        </button>
                      )
                    })}
                  </div>

                  {/* Expandable Full Month Calendar */}
                  {showFullCalendar && (
                    <div className="flex justify-center rounded-2xl border border-border bg-background p-4">
                      <Calendar
                        mode="single"
                        selected={booking.selectedDate}
                        month={booking.displayedMonth}
                        onMonthChange={booking.setDisplayedMonth}
                        disabled={booking.disabledDays}
                        onSelect={(date) => {
                          if (date) {
                            booking.setSelectedDate(date)
                            booking.setSelectedTime(null)
                          }
                        }}
                      />
                    </div>
                  )}

                  {/* Grouped Morning / Afternoon / Evening Slots */}
                  {booking.selectedDate && (
                    <div className="space-y-4 border-t border-border pt-4">
                      {booking.loadingSlots ? (
                        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                          {[0, 1, 2, 3, 4, 5].map((i) => (
                            <Skeleton key={i} className="h-10 rounded-xl" />
                          ))}
                        </div>
                      ) : booking.periods.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-border bg-background/60 p-5 text-center text-xs text-muted-foreground">
                          {isAr
                            ? 'لا توجد أوقات متاحة في هذا اليوم. جرّب اختيار يوم آخر.'
                            : 'No open slots remain on this date. Please select another day.'}
                        </div>
                      ) : (
                        booking.periods.map((period) => {
                          const iconName =
                            period.id === 'morning'
                              ? 'Sun'
                              : period.id === 'afternoon'
                                ? 'Sunset'
                                : 'Moon'
                          return (
                            <div key={period.id} className="space-y-2.5">
                              <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                                <AsaasIcon name={iconName} className="h-3.5 w-3.5 text-primary" />
                                <span>{isAr ? period.label.ar : period.label.en}</span>
                              </div>
                              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                {period.slots.map((slot) => {
                                  const isAvailable = slot.status === 'available'
                                  const isPicked = booking.selectedTime === slot.time
                                  return (
                                    <button
                                      key={slot.time}
                                      type="button"
                                      disabled={!isAvailable}
                                      data-testid={`pb-slot-${slot.time}`}
                                      onClick={() => booking.setSelectedTime(slot.time)}
                                      className={cn(
                                        'rounded-xl border px-3 py-2 text-xs font-semibold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed',
                                        isPicked
                                          ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                                          : 'border-border bg-background text-foreground hover:border-primary/50',
                                      )}
                                    >
                                      {slot.formattedTime || slot.time}
                                    </button>
                                  )
                                })}
                              </div>
                            </div>
                          )
                        })
                      )}
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Panel 4: Guest / Attendee Details */}
            <section
              id="pb-section-details"
              className={cn('rounded-3xl p-5 sm:p-6 shadow-xs space-y-5', asaas.theme.tokens.card)}
            >
              <div className="space-y-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                  {allowResourceSelection !== false ? '04' : '03'} ·{' '}
                  {isAr ? 'بيانات الحجز' : 'Attendee Information'}
                </span>
                <h2 className="text-lg font-bold text-foreground sm:text-xl">
                  {isAr ? 'أين نرسل تأكيد الموعد؟' : 'Where Should We Send Your Pass?'}
                </h2>
              </div>

              {booking.guestBookingDisabled ? (
                <div className="rounded-2xl border border-primary/30 bg-primary/5 p-5 space-y-3">
                  <div className="flex items-start gap-3">
                    <AsaasIcon name="Lock" className="h-5 w-5 shrink-0 text-primary mt-0.5" />
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-foreground">
                        {isAr
                          ? 'يتطلب هذا الحجز تسجيل الدخول أولاً'
                          : 'Sign In Required for This Service'}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {isAr
                          ? 'سجّل الدخول إلى حسابك للمتابعة وإتمام الحجز.'
                          : 'Please sign in to your account to reserve this experience.'}
                      </p>
                    </div>
                  </div>
                  <AsaasButton
                    href={booking.signInUrl}
                    variant="primary"
                    size="small"
                    label={isAr ? 'تسجيل الدخول' : 'Sign In to Continue'}
                  />
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="pb-guest-name">
                      {isAr ? 'الاسم الكامل' : 'Full Name'}{' '}
                      <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="pb-guest-name"
                      type="text"
                      value={booking.customerInfo.name}
                      onChange={(e) => booking.updateCustomerInfo({ name: e.target.value })}
                      placeholder={isAr ? 'الاسم الكامل' : 'Jane Doe'}
                      className="h-10 rounded-xl"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="pb-guest-email">
                      {isAr ? 'البريد الإلكتروني' : 'Email Address'}{' '}
                      <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="pb-guest-email"
                      type="email"
                      value={booking.customerInfo.email}
                      onChange={(e) => booking.updateCustomerInfo({ email: e.target.value })}
                      placeholder="name@example.com"
                      className="h-10 rounded-xl"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="pb-guest-phone">
                      {isAr ? 'رقم الجوال (اختياري)' : 'Phone Number (Optional)'}
                    </Label>
                    <Input
                      id="pb-guest-phone"
                      type="tel"
                      value={booking.customerInfo.phone}
                      onChange={(e) => booking.updateCustomerInfo({ phone: e.target.value })}
                      placeholder="+966 50 000 0000"
                      className="h-10 rounded-xl"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label>{isAr ? 'عدد الضيوف' : 'Party Size / Guests'}</Label>
                    <div className="flex h-10 items-center justify-between rounded-xl border border-border bg-background px-3">
                      <button
                        type="button"
                        aria-label={isAr ? 'تقليل العدد' : 'Decrease guests'}
                        onClick={() =>
                          booking.updateCustomerInfo({
                            guestsCount: Math.max(1, (booking.customerInfo.guestsCount || 1) - 1),
                          })
                        }
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-border text-foreground hover:bg-surface cursor-pointer"
                      >
                        <AsaasIcon name="Minus" className="h-3.5 w-3.5" />
                      </button>
                      <span className="text-sm font-bold text-foreground">
                        {booking.customerInfo.guestsCount || 1}
                      </span>
                      <button
                        type="button"
                        aria-label={isAr ? 'زيادة العدد' : 'Increase guests'}
                        onClick={() =>
                          booking.updateCustomerInfo({
                            guestsCount: (booking.customerInfo.guestsCount || 1) + 1,
                          })
                        }
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-border text-foreground hover:bg-surface cursor-pointer"
                      >
                        <AsaasIcon name="Plus" className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="pb-guest-notes">
                      {isAr ? 'ملاحظات إضافية (اختياري)' : 'Special Requests / Notes (Optional)'}
                    </Label>
                    <Textarea
                      id="pb-guest-notes"
                      rows={2}
                      value={booking.customerInfo.notes}
                      onChange={(e) => booking.updateCustomerInfo({ notes: e.target.value })}
                      placeholder={
                        isAr
                          ? 'أي تفضيلات أو تفاصيل يود المختص معرفتها...'
                          : 'Share any preferences or preparation notes...'
                      }
                      className="rounded-xl"
                    />
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* RIGHT COLUMN (5 cols): Sticky Live Reservation Ticket */}
          <aside
            data-testid="platform-booking-ticket"
            className="lg:col-span-5 lg:sticky lg:top-24"
          >
            <div className="overflow-hidden rounded-3xl border border-border bg-card text-card-foreground shadow-sm">
              {/* Ticket Header */}
              <div className="border-b border-border bg-primary/5 px-6 py-5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                    {isAr ? 'بطاقة الحجز المباشرة' : 'Live Reservation Pass'}
                  </p>
                  <h3 className="mt-0.5 text-lg font-bold text-foreground">
                    {selectedServiceTitle || (isAr ? 'بانتظار اختيار الخدمة' : 'Select an Experience')}
                  </h3>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary/15 text-primary">
                  <AsaasIcon name="ShieldCheck" className="h-5 w-5" />
                </div>
              </div>

              {/* Ticket Body Rows */}
              <div className="space-y-4 p-6">
                <dl className="space-y-3 text-sm">
                  {allowResourceSelection !== false && (
                    <div className="flex items-center justify-between gap-3">
                      <dt className="flex items-center gap-2 text-muted-foreground">
                        <AsaasIcon name="User" className="h-4 w-4 shrink-0" />
                        <span>{isAr ? 'المختص' : 'Specialist'}</span>
                      </dt>
                      <dd className="font-medium text-foreground text-end">
                        {booking.selectedService ? selectedResourceTitle : '—'}
                      </dd>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-3">
                    <dt className="flex items-center gap-2 text-muted-foreground">
                      <AsaasIcon name="Calendar" className="h-4 w-4 shrink-0" />
                      <span>{isAr ? 'التاريخ' : 'Date'}</span>
                    </dt>
                    <dd className="font-medium text-foreground text-end">
                      {booking.selectedDate
                        ? formatUtcDate(booking.selectedDate, asaas.i18n.locale)
                        : '—'}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <dt className="flex items-center gap-2 text-muted-foreground">
                      <AsaasIcon name="Clock" className="h-4 w-4 shrink-0" />
                      <span>{isAr ? 'الوقت والمدة' : 'Time & Duration'}</span>
                    </dt>
                    <dd className="font-medium text-foreground text-end">
                      {booking.selectedTime
                        ? `${booking.selectedTime} (${booking.selectedService?.duration || 60} ${isAr ? 'د' : 'min'})`
                        : '—'}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <dt className="flex items-center gap-2 text-muted-foreground">
                      <AsaasIcon name="Users" className="h-4 w-4 shrink-0" />
                      <span>{isAr ? 'الضيوف' : 'Guests'}</span>
                    </dt>
                    <dd className="font-medium text-foreground text-end">
                      {booking.customerInfo.guestsCount || 1}
                    </dd>
                  </div>
                </dl>

                {/* Dashed Ticket Divider + Pricing Breakdown */}
                <div className="border-t border-dashed border-border pt-4 space-y-2.5 text-sm">
                  {booking.selectedService && booking.pricing.currencyAvailable && (
                    <>
                      <div className="flex items-center justify-between text-muted-foreground">
                        <span>{isAr ? 'إجمالي رسوم الخدمة' : 'Full Service Fee'}</span>
                        <span>
                          {booking.pricing.isFree
                            ? isAr
                              ? 'مجاني'
                              : 'Free'
                            : asaas.currency.format(booking.pricing.fullPriceSmallest, {
                                isSmallestUnit: true,
                              })}
                        </span>
                      </div>

                      {booking.pricing.isDeposit && (
                        <div className="flex items-center justify-between text-muted-foreground">
                          <span>{isAr ? 'المتبقي عند الحضور' : 'Remaining on Arrival'}</span>
                          <span>
                            {asaas.currency.format(booking.pricing.balanceDueSmallest, {
                              isSmallestUnit: true,
                            })}
                          </span>
                        </div>
                      )}
                    </>
                  )}

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-base font-bold text-foreground">
                      {booking.pricing.isDeposit
                        ? isAr
                          ? 'العربون المستحق الآن'
                          : 'Deposit Due Now'
                        : isAr
                          ? 'المبلغ المستحق الآن'
                          : 'Due Now'}
                    </span>
                    <span
                      data-testid="pb-ticket-due-now"
                      className="text-xl font-extrabold text-primary"
                    >
                      {amountDueNowLabel}
                    </span>
                  </div>
                </div>

                {/* Alerts */}
                {booking.selectedService && !booking.pricing.currencyAvailable && (
                  <div
                    role="alert"
                    className={cn(
                      'flex items-start gap-2.5 rounded-2xl p-3.5 text-xs',
                      asaas.theme.tokens.badgeDestructive,
                    )}
                  >
                    <AsaasIcon name="CircleAlert" className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>
                      {isAr
                        ? `هذه الخدمة غير مسعّرة بعملة ${asaas.currency.code} حالياً.`
                        : `This service is not currently priced in ${asaas.currency.code}. Please switch currency.`}
                    </span>
                  </div>
                )}

                {booking.error && (
                  <div
                    role="alert"
                    className={cn(
                      'flex items-start gap-2.5 rounded-2xl p-3.5 text-xs',
                      asaas.theme.tokens.badgeDestructive,
                    )}
                  >
                    <AsaasIcon name="CircleAlert" className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{booking.error}</span>
                  </div>
                )}

                {/* Primary CTA */}
                <AsaasButton
                  type="button"
                  variant="primary"
                  size="large"
                  disabled={!canSubmitReservation || booking.submitting}
                  loading={booking.submitting}
                  data-testid="pb-submit-button"
                  onClick={() => {
                    void booking.submit()
                  }}
                  icon={
                    <AsaasIcon
                      name={isAr ? 'ArrowLeft' : 'ArrowRight'}
                      className="h-4 w-4"
                    />
                  }
                  iconPosition="right"
                  className="w-full rounded-2xl justify-center"
                  label={ctaLabel}
                />

                <p className="text-center text-xs text-muted-foreground">
                  {booking.pricing.requiresOnlineCheckout
                    ? isAr
                      ? 'يتم حجز الموعد مؤقتاً لمدة 5 دقائق فور انتقالك إلى صفحة الدفع.'
                      : 'Your slot is held exclusively for 5 minutes as you proceed to checkout.'
                    : isAr
                      ? 'تأكيد فوري بدون الحاجة للدفع المسبق.'
                      : 'Instant confirmation — no upfront online payment required.'}
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Mobile Sticky Bottom Checkout Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 px-4 py-3 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-xs text-muted-foreground">
              {selectedServiceTitle || (isAr ? 'اختر الخدمة' : 'Select a service')}
            </p>
            <p className="text-sm font-bold text-primary">{amountDueNowLabel}</p>
          </div>
          <AsaasButton
            type="button"
            variant="primary"
            size="medium"
            disabled={!canSubmitReservation || booking.submitting}
            loading={booking.submitting}
            onClick={() => {
              void booking.submit()
            }}
            label={isAr ? 'تأكيد الحجز' : 'Continue'}
          />
        </div>
      </div>
    </section>
  )
}

export default PlatformBookingBlockComponent
