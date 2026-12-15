'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { PublicSlotItem } from '@/reservations/actions/getPublicSlots.action'
import type {
  ResourceOption,
  ServiceOption,
} from '@/reservations/components/BookingWizard.client'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useOptionalCurrency } from '@/essentials/providers/Currency.provider'
import { useOptionalAppSettings } from '@/essentials/providers/AppSettings.provider'
import { useOptionalCheckout } from '@/ecommerce/providers/Checkout.provider'
import { useSession } from '@/auth/client'
import { resolveItemPrice } from '@/payments/currency/resolveItemPrice'
import {
  computeServiceBookingPricing,
  type ComputedServiceBookingPricing,
  type ServicePriceResolver,
} from '@/reservations/utils/servicePayment'
import {
  CONFIRMED_BOOKING_STORAGE_KEY,
  PENDING_BOOKING_STORAGE_KEY,
} from '@/reservations/utils/slotHold'
import { asaasClient } from '../client/createAsaasClient'
import { localizeText } from '../themeTokens'
import type {
  BookingCustomerInfo,
  BookingSlotPeriod,
  BookingWizardStep,
  MonthlyAvailabilityMap,
} from '../types'

const ALL_WIZARD_STEPS: BookingWizardStep[] = ['service', 'resource', 'datetime', 'info', 'confirm']

/** Filters active resources linked to a specific service. */
export function filterResourcesForService(
  service: ServiceOption | null | undefined,
  allResources: ResourceOption[],
): ResourceOption[] {
  if (!service) return allResources
  const linked = service.resources
  if (Array.isArray(linked) && linked.length > 0) {
    const linkedIds = new Set(linked.map((r) => String(typeof r === 'object' ? r.id : r)))
    const filtered = allResources.filter((r) => linkedIds.has(String(r.id)))
    if (filtered.length > 0) return filtered
    if (typeof linked[0] === 'object') return linked as unknown as ResourceOption[]
  }
  const reverseLinked = allResources.filter(
    (r) =>
      Array.isArray(r.services) &&
      r.services.some((s: any) => String(typeof s === 'object' ? s.id : s) === String(service.id)),
  )
  return reverseLinked.length > 0 ? reverseLinked : allResources
}

/** Groups flat slot items into Morning (`< 12:00`), Afternoon (`12:00-16:59`), and Evening (`>= 17:00`). */
export function groupSlotsIntoPeriods(slots: PublicSlotItem[]): BookingSlotPeriod[] {
  if (!slots || slots.length === 0) return []
  const morning: PublicSlotItem[] = []
  const afternoon: PublicSlotItem[] = []
  const evening: PublicSlotItem[] = []

  for (const slot of slots) {
    const h = parseInt(String(slot.time).split(':')[0] || '0', 10)
    if (h < 12) morning.push(slot)
    else if (h < 17) afternoon.push(slot)
    else evening.push(slot)
  }

  const grouped: BookingSlotPeriod[] = [
    { id: 'morning', label: { en: 'Morning', ar: 'الصباح' }, slots: morning },
    { id: 'afternoon', label: { en: 'Afternoon', ar: 'بعد الظهر' }, slots: afternoon },
    { id: 'evening', label: { en: 'Evening', ar: 'المساء' }, slots: evening },
  ]
  return grouped.filter((p) => p.slots.length > 0)
}

/** Builds normalized checkout line items and metadata matching CheckoutFlow & Stripe/Mollie/PayPal webhooks. */
export function buildBookingCheckoutPayload(args: {
  service: ServiceOption
  resource?: ResourceOption | null
  matchedResourceId?: string | number | null
  pricing: ComputedServiceBookingPricing
  startTimeIso: string
  endTimeIso: string
  customerInfo: BookingCustomerInfo
  locale?: string
}) {
  const {
    service,
    resource,
    matchedResourceId,
    pricing,
    startTimeIso,
    endTimeIso,
    customerInfo,
    locale = 'en',
  } = args

  const durationMinutes = Number(service.duration) || 60
  const localizedServiceName = localizeText(service.name, locale) || 'Service'
  const localizedResourceName = localizeText(resource?.name, locale) || undefined
  const holdResourceId = resource?.id || matchedResourceId || undefined

  const amountToChargeSmallest = pricing.isDeposit
    ? pricing.depositAmountSmallest
    : pricing.fullPriceSmallest
  const amountToChargeMajor = pricing.isDeposit ? pricing.depositAmount : pricing.fullPrice

  const isShippable = Boolean(
    (service as any).shippable ?? (service as any).requiresShipping ?? false,
  )

  const checkoutItems = [
    {
      id: String(service.id),
      collection: 'services',
      docId: String(service.id),
      title: `${localizedServiceName}${pricing.isDeposit ? ' (Deposit)' : ''}`,
      price: amountToChargeSmallest,
      quantity: 1,
      isDeposit: pricing.isDeposit,
      shippable: isShippable,
      requiresShipping: isShippable,
    },
  ]

  const checkoutData = {
    currency: pricing.currency.toLowerCase(),
    taxes: [] as any[],
    label: `${localizedServiceName} - ${customerInfo.name}`,
    isSubscription: false,
    metadata: {
      customerEmail: customerInfo.email,
      recipientName: customerInfo.name,
      phone: customerInfo.phone,
      serviceId: String(service.id),
      resourceId: holdResourceId ? String(holdResourceId) : '',
      bookingServiceName: localizedServiceName,
      bookingResourceName: localizedResourceName || '',
      bookingStartTime: startTimeIso,
      bookingEndTime: endTimeIso,
      bookingDuration: String(durationMinutes),
      bookingGuestsCount: String(customerInfo.guestsCount || 1),
      bookingPaymentMode: pricing.mode,
      bookingFullPriceSmallest: String(pricing.fullPriceSmallest),
      bookingRemainingBalanceSmallest: String(pricing.balanceDueSmallest),
    },
  }

  return {
    durationMinutes,
    localizedServiceName,
    localizedResourceName,
    holdResourceId,
    amountToChargeSmallest,
    amountToChargeMajor,
    isShippable,
    checkoutItems,
    checkoutData,
  }
}

export interface SubmitBookingFlowParams {
  service: ServiceOption
  resource?: ResourceOption | null
  selectedDate: Date
  selectedTime: string
  slots: PublicSlotItem[]
  customerInfo: BookingCustomerInfo
  pricing: ComputedServiceBookingPricing
  locale?: string
  confirmationSlug?: string
  checkoutSlug?: string
  replaceCartItems?: (items: any[]) => void
  addToCart?: (items: any[]) => void
  startCheckout?: (data: any) => void
  navigate?: (path: string) => void
  bookingApi?: Pick<
    typeof asaasClient.bookings,
    'releasePendingHold' | 'finalizeBooking' | 'holdSlot' | 'releaseHold'
  >
}

export type SubmitBookingFlowResult =
  | { success: true; flow: 'instant' | 'checkout'; redirectUrl: string; reservationId?: string }
  | { success: false; error: string }

/**
 * Pure orchestration helper executing Asaas's booking submission contract:
 * - Free / Pay on Arrival -> creates reservation via `finalizeBooking`, saves confirmation snapshot, redirects to confirmation page.
 * - Full / Deposit -> places `/api/reserve/hold`, stages CheckoutProvider + `sessionStorage`, redirects to checkout page, and releases hold on error.
 */
export async function submitBookingFlow(
  params: SubmitBookingFlowParams,
): Promise<SubmitBookingFlowResult> {
  const {
    service,
    resource,
    selectedDate,
    selectedTime,
    slots,
    customerInfo,
    pricing,
    locale = 'en',
    confirmationSlug = 'order-confirmation',
    checkoutSlug = 'checkout',
    replaceCartItems,
    addToCart,
    startCheckout,
    navigate,
    bookingApi = asaasClient.bookings,
  } = params

  if (!pricing.currencyAvailable) {
    return {
      success: false,
      error:
        locale === 'ar'
          ? `هذه الخدمة غير متاحة للشراء بعملة ${pricing.currency} حالياً. يرجى تغيير العملة أو اختيار خدمة أخرى.`
          : `This service is not available in ${pricing.currency}. Please switch currency or select another service.`,
    }
  }

  let acquiredHoldToken: string | undefined

  try {
    await bookingApi.releasePendingHold()

    const year = selectedDate.getFullYear()
    const month = String(selectedDate.getMonth() + 1).padStart(2, '0')
    const day = String(selectedDate.getDate()).padStart(2, '0')
    const [hours, minutes] = selectedTime.split(':')
    const startTimeIso = `${year}-${month}-${day}T${hours}:${minutes}:00.000Z`
    const durationMinutes = Number(service.duration) || 60
    const endTimeIso = new Date(
      new Date(startTimeIso).getTime() + durationMinutes * 60 * 1000,
    ).toISOString()

    // Flow A: Free or Pay on Arrival
    if (!pricing.requiresOnlineCheckout) {
      const result = await bookingApi.finalizeBooking({
        serviceId: service.id,
        resourceId: resource?.id || undefined,
        startTime: startTimeIso,
        endTime: endTimeIso,
        guestName: customerInfo.name,
        guestEmail: customerInfo.email,
        guestPhone: customerInfo.phone || undefined,
        guestsCount: customerInfo.guestsCount,
        notes: customerInfo.notes || undefined,
        amountPaid: 0,
        remainingBalance: pricing.balanceDue,
        isDeposit: false,
        paymentMethod: 'free',
        currency: pricing.currency,
      })

      if (!result || !result.success) {
        return {
          success: false,
          error: result?.message || 'Could not complete reservation. Please try again.',
        }
      }

      const resId = result.reservationId || 'CONFIRMED'
      const displayRef = result.reference || resId

      if (typeof window !== 'undefined' && typeof window.sessionStorage !== 'undefined') {
        try {
          window.sessionStorage.removeItem(PENDING_BOOKING_STORAGE_KEY)
          window.sessionStorage.setItem(
            CONFIRMED_BOOKING_STORAGE_KEY,
            JSON.stringify({
              id: displayRef,
              reservationId: resId,
              serviceName: localizeText(service.name, locale) || 'Booked Service',
              resourceName:
                localizeText((result as any).resourceName, locale) ||
                localizeText(resource?.name, locale) ||
                undefined,
              startTime: startTimeIso,
              endTime: endTimeIso,
              guestName: customerInfo.name,
              guestEmail: customerInfo.email,
              guestPhone: customerInfo.phone || undefined,
              status: 'confirmed',
              paymentMode: pricing.mode,
              paymentStatus:
                (result as any).reservation?.paymentStatus ||
                (pricing.isPayOnArrival ? 'unpaid' : 'free'),
              amountPaid: (result as any).reservation?.amountPaid ?? 0,
              remainingBalance: (result as any).reservation?.remainingBalance ?? pricing.balanceDue,
              currency: pricing.currency,
            }),
          )
        } catch {}
      }

      const slug = (confirmationSlug || 'order-confirmation').trim().replace(/^\/+/, '')
      const redirectUrl = `/${slug}?type=booking&id=${encodeURIComponent(resId)}`
      navigate?.(redirectUrl)
      return { success: true, flow: 'instant', redirectUrl, reservationId: resId }
    }

    // Flow B: Paid Booking (Full or Deposit)
    const matchedSlot = slots.find((s) => s.time === selectedTime)
    const checkoutPayload = buildBookingCheckoutPayload({
      service,
      resource,
      matchedResourceId: matchedSlot?.availableResourceId,
      pricing,
      startTimeIso,
      endTimeIso,
      customerInfo,
      locale,
    })

    const holdRes = await bookingApi.holdSlot({
      serviceId: service.id,
      resourceId: checkoutPayload.holdResourceId ?? null,
      startTime: startTimeIso,
      endTime: endTimeIso,
      ttlMinutes: 5,
      locale,
    })

    if (!holdRes.success || !holdRes.token) {
      return {
        success: false,
        error: holdRes.error || 'Selected time slot could not be reserved.',
      }
    }

    acquiredHoldToken = holdRes.token

    if (typeof replaceCartItems === 'function') {
      replaceCartItems(checkoutPayload.checkoutItems)
    } else {
      addToCart?.(checkoutPayload.checkoutItems)
    }
    startCheckout?.(checkoutPayload.checkoutData)

    if (typeof window !== 'undefined' && typeof window.sessionStorage !== 'undefined') {
      window.sessionStorage.setItem(
        PENDING_BOOKING_STORAGE_KEY,
        JSON.stringify({
          ...(holdRes.holdId ? { holdId: holdRes.holdId } : {}),
          holdToken: acquiredHoldToken,
          serviceId: service.id,
          serviceName: checkoutPayload.localizedServiceName,
          resourceId: resource?.id ?? checkoutPayload.holdResourceId,
          resourceName: checkoutPayload.localizedResourceName,
          duration: checkoutPayload.durationMinutes,
          startTime: startTimeIso,
          endTime: endTimeIso,
          guestName: customerInfo.name,
          guestEmail: customerInfo.email,
          guestPhone: customerInfo.phone,
          guestsCount: customerInfo.guestsCount,
          notes: customerInfo.notes,
          paymentMode: pricing.mode,
          fullPrice: pricing.fullPrice,
          fullPriceSmallest: pricing.fullPriceSmallest,
          amountPaid: checkoutPayload.amountToChargeMajor,
          amountPaidSmallest: checkoutPayload.amountToChargeSmallest,
          remainingBalance: pricing.balanceDue,
          remainingBalanceSmallest: pricing.balanceDueSmallest,
          isDeposit: pricing.isDeposit,
          shippable: checkoutPayload.isShippable,
          currency: pricing.currency,
        }),
      )
    }

    const normalizedCheckoutSlug = (checkoutSlug || 'checkout').trim().replace(/^\/+/, '')
    const redirectUrl = `/${normalizedCheckoutSlug}`
    navigate?.(redirectUrl)
    return { success: true, flow: 'checkout', redirectUrl }
  } catch (err: any) {
    if (acquiredHoldToken) {
      await bookingApi.releaseHold(acquiredHoldToken).catch(() => {})
      if (typeof window !== 'undefined' && typeof window.sessionStorage !== 'undefined') {
        try {
          window.sessionStorage.removeItem(PENDING_BOOKING_STORAGE_KEY)
        } catch {}
      }
    }
    return {
      success: false,
      error: err?.message || 'An unexpected error occurred while processing your booking.',
    }
  }
}

export interface UseBookingFlowOptions {
  /** Preselected service document (e.g. from Single Service template page). */
  initialService?: ServiceOption | null
  /** Preselected specialist/resource ID. */
  initialResourceId?: string | number | null
  /** Lock service selection so users start on specialist or date/time step. */
  lockService?: boolean
  /** When false, skips the staff/resource selection step and assigns available capacity automatically. @default true */
  allowResourceSelection?: boolean
  /** Optional SSR-preloaded services list (skips redundant client fetch when provided). */
  allServices?: ServiceOption[]
  /** Optional SSR-preloaded resources list. */
  allResources?: ResourceOption[]
  /** Automatically fetch active services & resources on mount if not preloaded. @default true */
  autoFetchCatalog?: boolean
  confirmationSlug?: string
  checkoutSlug?: string
  signInCallbackUrl?: string
  onConfirmed?: (result: Extract<SubmitBookingFlowResult, { success: true }>) => void
}

/**
 * Complete headless booking wizard controller hook for custom branded booking forms.
 * Handles services/resources catalog loading, monthly availability, daily rolled slots,
 * multi-currency deposit/full/pay-on-arrival pricing, slot holds, and checkout/instant confirmation.
 */
export function useBookingFlow(options: UseBookingFlowOptions = {}) {
  const {
    initialService = null,
    initialResourceId = null,
    lockService = false,
    allowResourceSelection = true,
    allServices: propServices,
    allResources: propResources,
    autoFetchCatalog = true,
    confirmationSlug: propConfirmationSlug,
    checkoutSlug: propCheckoutSlug,
    signInCallbackUrl,
    onConfirmed,
  } = options

  const router = useRouter()
  const { locale } = useLocale()
  const currencyCtx = useOptionalCurrency()
  const appSettings = useOptionalAppSettings()
  const checkoutCtx = useOptionalCheckout()
  const { data: sessionData } = useSession()

  const activeSteps = useMemo<BookingWizardStep[]>(
    () =>
      allowResourceSelection
        ? ALL_WIZARD_STEPS
        : ALL_WIZARD_STEPS.filter((s) => s !== 'resource'),
    [allowResourceSelection],
  )
  const initialUnlockedStep: BookingWizardStep = allowResourceSelection ? 'resource' : 'datetime'

  const [services, setServices] = useState<ServiceOption[]>(() =>
    propServices && propServices.length > 0
      ? propServices
      : initialService
        ? [initialService]
        : [],
  )
  const [resources, setResources] = useState<ResourceOption[]>(() => propResources || [])
  const [loadingCatalog, setLoadingCatalog] = useState<boolean>(
    Boolean(autoFetchCatalog && (!propServices || !propResources)),
  )

  const [step, setStep] = useState<BookingWizardStep>(
    initialService ? initialUnlockedStep : 'service',
  )
  const [selectedService, setSelectedService] = useState<ServiceOption | null>(initialService)
  const [selectedResource, setSelectedResource] = useState<ResourceOption | null>(() => {
    if (!initialResourceId || !propResources) return null
    return propResources.find((r) => String(r.id) === String(initialResourceId)) || null
  })

  const [displayedMonth, setDisplayedMonth] = useState<Date>(() => new Date())
  const [monthAvailability, setMonthAvailability] = useState<MonthlyAvailabilityMap | null>(null)
  const [loadingMonthAvailability, setLoadingMonthAvailability] = useState(false)

  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined)
  const [selectedTime, setSelectedTime] = useState<string | null>(null)
  const [slots, setSlots] = useState<PublicSlotItem[]>([])
  const [loadingSlots, setLoadingSlots] = useState(false)
  const [slotRefreshKey, setSlotRefreshKey] = useState(0)

  const [customerInfo, setCustomerInfo] = useState<BookingCustomerInfo>({
    name: '',
    email: '',
    phone: '',
    guestsCount: 1,
    notes: '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Pre-fill authenticated member contact details without clobbering manual input
  useEffect(() => {
    const sessionUser = sessionData?.user as { name?: string | null; email?: string | null } | undefined
    if (!sessionUser) return
    setCustomerInfo((prev) => {
      const nextName = prev.name || sessionUser.name || ''
      const nextEmail = prev.email || sessionUser.email || ''
      if (nextName === prev.name && nextEmail === prev.email) return prev
      return { ...prev, name: nextName, email: nextEmail }
    })
  }, [sessionData?.user])

  const initialServiceId = initialService?.id ?? null

  // Fetch catalog when needed
  useEffect(() => {
    if (!autoFetchCatalog) {
      setLoadingCatalog(false)
      return
    }
    let cancelled = false
    const hasLockedObject = Boolean(lockService && initialService)
    const shouldFetchServices = !hasLockedObject && (!propServices || propServices.length === 0)
    const shouldFetchResources =
      !(!allowResourceSelection && hasLockedObject) &&
      (!propResources || propResources.length === 0)

    if (!shouldFetchServices && !shouldFetchResources) {
      setLoadingCatalog(false)
      return
    }

    setLoadingCatalog(true)
    const servicesPromise = shouldFetchServices
      ? asaasClient.bookings.listServices({ locale }).catch(() => ({ docs: [] as ServiceOption[] }))
      : Promise.resolve({ docs: propServices || (initialService ? [initialService] : []) })
    const resourcesPromise = shouldFetchResources
      ? asaasClient.bookings
          .listResources({ locale })
          .catch(() => ({ docs: [] as ResourceOption[] }))
      : Promise.resolve({ docs: propResources || [] })

    Promise.all([servicesPromise, resourcesPromise]).then(([svcData, resData]) => {
      if (cancelled) return
      setServices(svcData.docs || [])
      setResources(resData.docs || [])
      setLoadingCatalog(false)
    })

    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by stable primitives
  }, [autoFetchCatalog, locale, lockService, allowResourceSelection, initialServiceId])

  // Sync resource & step when config changes
  useEffect(() => {
    if (!allowResourceSelection) {
      setSelectedResource((prev) => (prev ? null : prev))
      setStep((curr) => (curr === 'resource' ? 'datetime' : curr))
    }
    if (!initialService) return
    setSelectedService((prev) =>
      prev && String(prev.id) === String(initialService.id) ? prev : initialService,
    )
    setStep((curr) => (curr === 'service' ? initialUnlockedStep : curr))
  }, [initialService, allowResourceSelection, initialUnlockedStep])

  // Release abandoned holds on mount
  useEffect(() => {
    let active = true
    void asaasClient.bookings.releasePendingHold().then((released) => {
      if (active && released) setSlotRefreshKey((k) => k + 1)
    })
    return () => {
      active = false
    }
  }, [])

  // Fetch monthly calendar availability
  useEffect(() => {
    if (!selectedService?.id) {
      setMonthAvailability(null)
      return
    }
    const controller = new AbortController()
    setLoadingMonthAvailability(true)
    const year = displayedMonth.getFullYear()
    const month = String(displayedMonth.getMonth() + 1).padStart(2, '0')

    asaasClient.bookings
      .getMonthlyAvailability({
        serviceId: selectedService.id,
        resourceId: selectedResource?.id ?? null,
        month: `${year}-${month}`,
        locale,
        signal: controller.signal,
      })
      .then((res) => {
        if (res?.success) setMonthAvailability(res.days)
      })
      .catch(() => setMonthAvailability(null))
      .finally(() => setLoadingMonthAvailability(false))

    return () => controller.abort()
  }, [selectedService?.id, selectedResource?.id, displayedMonth, locale])

  // Fetch day slots when date changes
  useEffect(() => {
    if (!selectedDate || !selectedService) {
      setSlots([])
      return
    }
    const year = selectedDate.getFullYear()
    const month = String(selectedDate.getMonth() + 1).padStart(2, '0')
    const day = String(selectedDate.getDate()).padStart(2, '0')
    const dateStr = `${year}-${month}-${day}`
    let mounted = true
    setLoadingSlots(true)

    asaasClient.bookings
      .getSlots({
        serviceId: selectedService.id,
        resourceId: selectedResource?.id ? String(selectedResource.id) : null,
        date: dateStr,
        serviceDuration: selectedService.duration || 60,
      })
      .then((res) => {
        if (!mounted) return
        if (res.success && Array.isArray(res.slots)) {
          setSlots(res.slots)
          setSelectedTime((curr) =>
            res.slots.some((s) => s.time === curr && s.status === 'available') ? curr : null,
          )
        } else {
          setSlots([])
        }
      })
      .catch(() => {
        if (mounted) setSlots([])
      })
      .finally(() => {
        if (mounted) setLoadingSlots(false)
      })

    return () => {
      mounted = false
    }
  }, [selectedDate, selectedResource?.id, selectedService, slotRefreshKey])

  const activeCurrency = currencyCtx?.currency || appSettings?.defaultCurrency || 'USD'
  const resolvePrice: ServicePriceResolver | undefined = currencyCtx
    ? (item, opts) => currencyCtx.resolvePrice(item, opts)
    : (item, opts) =>
        resolveItemPrice(item, {
          targetCurrency: opts?.targetCurrency || activeCurrency,
          baseCurrency: appSettings?.defaultCurrency || 'USD',
          conversionMode: (appSettings?.currencyConversionMode as any) || 'manual',
          rates: appSettings?.rates || {},
          isSmallestUnit: opts?.isSmallestUnit,
        })

  const pricing = useMemo(
    () =>
      computeServiceBookingPricing({
        service: selectedService,
        activeCurrency,
        resolvePrice,
      }),
    [selectedService, activeCurrency, resolvePrice],
  )

  const availableResources = useMemo(
    () => filterResourcesForService(selectedService, resources),
    [selectedService, resources],
  )

  const periods = useMemo(() => groupSlotsIntoPeriods(slots), [slots])

  const nowForUtc = new Date()
  const utcToday = useMemo(
    () => new Date(nowForUtc.getUTCFullYear(), nowForUtc.getUTCMonth(), nowForUtc.getUTCDate()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  const disabledDays = useMemo(() => {
    const matchers: Array<Date | { before: Date }> = [{ before: utcToday }]
    if (monthAvailability) {
      for (const [dateStr, { available }] of Object.entries(monthAvailability)) {
        if (!available) {
          const [y, m, d] = dateStr.split('-').map(Number)
          matchers.push(new Date(y, m - 1, d))
        }
      }
    }
    return matchers
  }, [monthAvailability, utcToday])

  const isServiceLocked = Boolean(lockService && (initialService || selectedService))
  const minStepIndex = isServiceLocked ? activeSteps.indexOf(initialUnlockedStep) : 0
  const currentStepIndex = activeSteps.indexOf(step)
  const canGoBack = currentStepIndex > minStepIndex

  const guestBookingDisabled =
    selectedService?.allowGuestBooking === 'disabled' && !sessionData?.user

  const canProceed = useMemo(() => {
    switch (step) {
      case 'service':
        return Boolean(selectedService) && pricing.currencyAvailable
      case 'resource':
        return true
      case 'datetime':
        return Boolean(selectedDate && selectedTime)
      case 'info':
        return (
          !guestBookingDisabled &&
          Boolean(customerInfo.name.trim()) &&
          customerInfo.email.includes('@')
        )
      case 'confirm':
        return !guestBookingDisabled
      default:
        return false
    }
  }, [step, selectedService, pricing.currencyAvailable, selectedDate, selectedTime, customerInfo, guestBookingDisabled])

  const selectService = useCallback((service: ServiceOption) => {
    setSelectedService(service)
    setSelectedResource(null)
    setSelectedTime(null)
    setError(null)
  }, [])

  const selectResource = useCallback((resource: ResourceOption | null) => {
    setSelectedResource(resource)
    setSelectedTime(null)
    setError(null)
  }, [])

  const updateCustomerInfo = useCallback((patch: Partial<BookingCustomerInfo>) => {
    setCustomerInfo((prev) => ({ ...prev, ...patch }))
  }, [])

  const goNext = useCallback(() => {
    const idx = activeSteps.indexOf(step)
    if (idx !== -1 && idx < activeSteps.length - 1) {
      setStep(activeSteps[idx + 1]!)
    }
  }, [activeSteps, step])

  const goBack = useCallback(() => {
    const idx = activeSteps.indexOf(step)
    if (idx > minStepIndex) {
      setStep(activeSteps[idx - 1]!)
    }
  }, [activeSteps, step, minStepIndex])

  const reset = useCallback(() => {
    setSelectedService(initialService)
    setSelectedResource(null)
    setSelectedDate(undefined)
    setSelectedTime(null)
    setError(null)
    setStep(initialService ? initialUnlockedStep : 'service')
  }, [initialService, initialUnlockedStep])

  const confirmationSlug =
    propConfirmationSlug || appSettings?.orderConfirmationSlug || 'order-confirmation'
  const checkoutSlug = propCheckoutSlug || appSettings?.checkoutSlug || 'checkout'
  const loginPath = `/${(appSettings?.loginSlug || 'login').trim().replace(/^\/+/, '')}`
  const bookingPath = `/${(appSettings?.bookingSlug || 'booking').trim().replace(/^\/+/, '')}`

  const submit = useCallback(async (): Promise<SubmitBookingFlowResult> => {
    if (!selectedService || !selectedDate || !selectedTime) {
      const msg =
        locale === 'ar'
          ? 'يرجى استكمال اختيار الخدمة والتاريخ والوقت.'
          : 'Please complete selecting a service, date, and time slot.'
      setError(msg)
      return { success: false, error: msg }
    }

    if (guestBookingDisabled) {
      const msg =
        locale === 'ar'
          ? 'يتطلب حجز هذه الخدمة تسجيل الدخول أولاً.'
          : 'Please sign in to book this service.'
      setError(msg)
      return { success: false, error: msg }
    }

    setSubmitting(true)
    setError(null)

    const result = await submitBookingFlow({
      service: selectedService,
      resource: selectedResource,
      selectedDate,
      selectedTime,
      slots,
      customerInfo,
      pricing,
      locale,
      confirmationSlug,
      checkoutSlug,
      replaceCartItems: checkoutCtx?.replaceCartItems,
      addToCart: checkoutCtx?.addToCart,
      startCheckout: checkoutCtx?.startCheckout,
      navigate: (path) => router.push(path),
    })

    if (!result.success) {
      setError(result.error)
      setSubmitting(false)
      return result
    }

    onConfirmed?.(result)
    return result
  }, [
    selectedService,
    selectedDate,
    selectedTime,
    guestBookingDisabled,
    locale,
    selectedResource,
    slots,
    customerInfo,
    pricing,
    confirmationSlug,
    checkoutSlug,
    checkoutCtx,
    router,
    onConfirmed,
  ])

  return {
    // Catalog
    services,
    resources,
    availableResources,
    loadingCatalog,

    // Step state
    steps: activeSteps,
    step,
    setStep,
    currentStepIndex,
    canProceed,
    canGoBack,
    isServiceLocked,
    goNext,
    goBack,
    reset,

    // Selections
    selectedService,
    selectService,
    selectedResource,
    selectResource,
    displayedMonth,
    setDisplayedMonth,
    monthAvailability,
    loadingMonthAvailability,
    disabledDays,
    selectedDate,
    setSelectedDate,
    slots,
    periods,
    loadingSlots,
    selectedTime,
    setSelectedTime,
    customerInfo,
    setCustomerInfo,
    updateCustomerInfo,

    // Pricing & policy
    pricing,
    guestBookingDisabled,
    signInUrl: `${loginPath}?redirect=${encodeURIComponent(signInCallbackUrl || bookingPath)}`,

    // Submission
    submitting,
    error,
    setError,
    submit,
  }
}

export type UseBookingFlowReturn = ReturnType<typeof useBookingFlow>
