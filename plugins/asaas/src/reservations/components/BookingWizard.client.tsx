'use client'

import React, { useState, useCallback, useMemo, useEffect } from 'react'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import {
  getPublicSlotsAction,
  type PublicSlotItem,
} from '@/reservations/actions/getPublicSlots.action'
import { finalizeBookingAction } from '@/reservations/actions/finalizeBooking.action'
import { useRouter } from 'next/navigation'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useCurrency } from '@/essentials/providers/Currency.provider'
import { useSession } from '@/auth/client'
import { useOptionalAppSettings } from '@/essentials/providers/AppSettings.provider'
import { useCheckout } from '@/ecommerce/providers/Checkout.provider'
import { AsaasButton, AsaasInput, Price } from '@/ui'
import { MediaRenderer } from '@/ui'
import { cn } from '@/core'
import { computeServiceBookingPricing } from '@/reservations/utils/servicePayment'
import {
  CONFIRMED_BOOKING_STORAGE_KEY,
  PENDING_BOOKING_STORAGE_KEY,
  formatSlotHoldError,
  parseSlotHoldResponse,
  releaseHoldByToken,
  releasePendingBookingHold,
} from '@/reservations/utils/slotHold'
import {
  CalendarCheck as CalendarCheckIcon,
  ChevronRight,
  ChevronLeft,
  Clock as ClockIcon,
  User as UserIcon,
  Package as PackageIcon,
  Check as CheckIcon,
  Loader as LoaderIcon,
  Users as UsersIcon,
  CreditCard,
  MapPin,
  Sparkles,
  Search as SearchIcon,
  Calendar as CalendarIcon,
  Mail as MailIcon,
  Phone as PhoneIcon,
  FileText as FileTextIcon,
  ShieldCheck,
  Lock as LockIcon,
  Hourglass as HourglassIcon,
  Sun as SunIcon,
  Sunset,
  Moon as MoonIcon,
} from 'lucide-react'
import { DayPicker } from 'react-day-picker'
import 'react-day-picker/style.css'

function getLocalizedText(value: unknown, currentLocale: string = 'en'): string {
  if (!value) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number') return String(value)
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>
    if (typeof record[currentLocale] === 'string' && record[currentLocale]) {
      return record[currentLocale] as string
    }
    if (typeof record.en === 'string' && record.en) {
      return record.en as string
    }
    if (typeof record.ar === 'string' && record.ar) {
      return record.ar as string
    }
    const firstVal = Object.values(record).find((v) => typeof v === 'string')
    if (firstVal) return firstVal as string
  }
  return ''
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ServiceOption {
  id: string | number
  name?: string | null
  slug?: string | null
  shortDescription?: string | null
  thumbnail?: any
  duration?: number | null
  durationType?: string | null
  paymentRequirement?: 'full' | 'deposit' | 'pay_on_arrival' | 'free' | 'none' | null
  depositType?: 'fixed' | 'percentage' | null
  depositAmount?: number | null
  allowGuestBooking?: 'inherit' | 'enabled' | 'disabled' | null
  businessType?: string | null
  badge?: string | null
  minGuests?: number | null
  maxGuests?: number | null
  resources?: Array<{
    id?: string | number
    name?: string | null
    avatar?: any
    title?: string | null
  }> | null
  category?: { id: string; name?: string | Record<string, string>; slug?: string } | string | null
  [key: string]: unknown
}

export interface ResourceOption {
  id: string | number
  name?: string | null
  avatar?: any
  title?: string | null
  location?: string | null
  resourceType?: string | null
  services?: any[] | null
}

export interface BookingWizardStepLabels {
  service?: string | null
  dateTime?: string | null
  details?: string | null
  payment?: string | null
  summary?: string | null
}

interface BookingWizardProps {
  initialService?: ServiceOption | null
  initialResourceId?: string | null
  lockService?: boolean
  allowResourceSelection?: boolean
  allServices: ServiceOption[]
  allResources?: ResourceOption[]
  locale: string
  stepLabels?: BookingWizardStepLabels | null
  pageId?: string
  blockId?: string
  /** Slug of the confirmation page (default: 'order-confirmation') */
  confirmationSlug?: string | null
  /** Slug of the checkout page for paid bookings (default: 'checkout') */
  checkoutSlug?: string | null
  /** Optional path to return to after signing in when guest booking is disabled */
  signInCallbackUrl?: string | null
  className?: string
}

type WizardStep = 'service' | 'resource' | 'datetime' | 'info' | 'confirm'

interface BookingInfo {
  name: string
  email: string
  phone: string
  guestsCount: number
  notes: string
}

interface CategoryTab {
  id: string
  label: string
}

// ---------------------------------------------------------------------------
// Step Indicator
// ---------------------------------------------------------------------------

const STEPS: WizardStep[] = ['service', 'resource', 'datetime', 'info', 'confirm']

function StepIndicator({
  steps,
  currentStep,
  t,
  stepLabels,
  pageId,
  blockId,
  locale,
}: {
  steps: WizardStep[]
  currentStep: WizardStep
  t: (k: string) => string
  stepLabels?: BookingWizardStepLabels | null
  pageId?: string
  blockId?: string
  locale: string
}) {
  const { canEdit, editModeActive } = useFrontendEdit()
  const isEditing = canEdit && editModeActive && Boolean(pageId && blockId)

  const labels: Record<WizardStep, string> = {
    service:
      stepLabels?.service ||
      (t('booking.stepService') !== 'booking.stepService' ? t('booking.stepService') : 'Service'),
    resource:
      t('booking.stepStaff') !== 'booking.stepStaff' ? t('booking.stepStaff') : 'Specialist',
    datetime:
      stepLabels?.dateTime ||
      (t('booking.stepDateTime') !== 'booking.stepDateTime'
        ? t('booking.stepDateTime')
        : 'Date & Time'),
    info:
      stepLabels?.details ||
      (t('booking.stepInfo') !== 'booking.stepInfo' ? t('booking.stepInfo') : 'Your Info'),
    confirm:
      stepLabels?.summary ||
      (t('booking.stepConfirm') !== 'booking.stepConfirm' ? t('booking.stepConfirm') : 'Confirm'),
  }

  const stepFieldMap: Partial<
    Record<
      WizardStep,
      {
        field: `stepLabels.${keyof BookingWizardStepLabels}`
        raw?: string | null
        fallback: string
      }
    >
  > = {
    service: {
      field: 'stepLabels.service',
      raw: stepLabels?.service,
      fallback:
        t('booking.stepService') !== 'booking.stepService' ? t('booking.stepService') : 'Service',
    },
    datetime: {
      field: 'stepLabels.dateTime',
      raw: stepLabels?.dateTime,
      fallback:
        t('booking.stepDateTime') !== 'booking.stepDateTime'
          ? t('booking.stepDateTime')
          : 'Date & Time',
    },
    info: {
      field: 'stepLabels.details',
      raw: stepLabels?.details,
      fallback: t('booking.stepInfo') !== 'booking.stepInfo' ? t('booking.stepInfo') : 'Your Info',
    },
    confirm: {
      field: 'stepLabels.summary',
      raw: stepLabels?.summary,
      fallback:
        t('booking.stepConfirm') !== 'booking.stepConfirm' ? t('booking.stepConfirm') : 'Confirm',
    },
  }

  const currentIdx = steps.indexOf(currentStep)

  return (
    <nav
      className="flex flex-col items-center w-full max-w-2xl mx-auto px-2"
      aria-label="Booking steps"
    >
      <div className="flex items-center justify-between w-full">
        {steps.map((step, idx) => {
          const isDone = idx < currentIdx
          const isActive = idx === currentIdx
          const editableMeta = stepFieldMap[step]

          return (
            <React.Fragment key={step}>
              <div className="flex flex-col items-center gap-2">
                <div
                  className={cn(
                    'flex size-9 sm:size-10 items-center justify-center rounded-2xl border-2 text-xs sm:text-sm font-bold transition-all duration-300',
                    isDone &&
                      'border-primary bg-primary text-primary-foreground shadow-md shadow-primary/20',
                    isActive &&
                      'border-primary bg-primary/15 text-primary scale-110 shadow-lg shadow-primary/25 ring-4 ring-primary/15',
                    !isDone && !isActive && 'border-border/80 bg-muted/40 text-muted-foreground',
                  )}
                >
                  {isDone ? <CheckIcon className="size-4 stroke-[3]" /> : idx + 1}
                </div>
                <span
                  className={cn(
                    'hidden sm:block text-[11px] font-semibold transition-colors text-center',
                    isEditing ? 'whitespace-nowrap' : 'truncate max-w-[84px]',
                    isActive
                      ? 'text-primary font-bold'
                      : isDone
                        ? 'text-foreground'
                        : 'text-muted-foreground/60',
                  )}
                >
                  {editableMeta && pageId && blockId ? (
                    <EditableText
                      value={editableMeta.raw ?? ''}
                      pageId={pageId}
                      blockId={blockId}
                      field={editableMeta.field}
                      locale={locale}
                      placeholder={editableMeta.fallback}
                      as="span"
                    />
                  ) : (
                    labels[step]
                  )}
                </span>
              </div>

              {idx < steps.length - 1 && (
                <div
                  className={cn(
                    'h-0.5 flex-1 mx-1.5 sm:mx-3 rounded-full transition-all duration-500',
                    idx < currentIdx ? 'bg-primary' : 'bg-border/60',
                  )}
                />
              )}
            </React.Fragment>
          )
        })}
      </div>

      {isEditing && pageId && blockId && (
        <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-background/80 px-2.5 py-0.5 text-[11px] text-muted-foreground">
          <span>Payment step label:</span>
          <EditableText
            value={stepLabels?.payment ?? ''}
            pageId={pageId}
            blockId={blockId}
            field="stepLabels.payment"
            locale={locale}
            placeholder="Payment"
            as="span"
          />
        </div>
      )}
    </nav>
  )
}

// ---------------------------------------------------------------------------
// Main Booking Wizard
// ---------------------------------------------------------------------------

export const BookingWizard: React.FC<BookingWizardProps> = ({
  initialService = null,
  initialResourceId = null,
  lockService = false,
  allowResourceSelection = true,
  allServices,
  allResources = [],
  locale,
  stepLabels,
  pageId = '',
  blockId = '',
  confirmationSlug = 'order-confirmation',
  checkoutSlug = 'checkout',
  signInCallbackUrl,
  className,
}) => {
  const { t, dir } = useLocale()
  const { currency: activeCurrency, resolvePrice } = useCurrency()
  const { data: sessionData } = useSession()
  const appSettings = useOptionalAppSettings()
  const router = useRouter()
  const { startCheckout, addToCart, replaceCartItems } = useCheckout()
  const isRtl = dir === 'rtl'

  const activeSteps = useMemo<WizardStep[]>(
    () => (allowResourceSelection ? STEPS : STEPS.filter((s) => s !== 'resource')),
    [allowResourceSelection],
  )
  const initialUnlockedStep: WizardStep = allowResourceSelection ? 'resource' : 'datetime'

  const [step, setStep] = useState<WizardStep>(initialService ? initialUnlockedStep : 'service')
  const [selectedService, setSelectedService] = useState<ServiceOption | null>(initialService)
  const [selectedResource, setSelectedResource] = useState<ResourceOption | null>(
    initialResourceId
      ? allResources.find((r) => String(r.id) === String(initialResourceId)) || null
      : null,
  )
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined)
  const [selectedTime, setSelectedTime] = useState<string | null>(null)
  const [monthAvailability, setMonthAvailability] = useState<Record<
    string,
    { available: boolean }
  > | null>(null)
  const [loadingMonthAvailability, setLoadingMonthAvailability] = useState(false)
  const [bookingInfo, setBookingInfo] = useState<BookingInfo>({
    name: '',
    email: '',
    phone: '',
    guestsCount: 1,
    notes: '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [searchFilter, setSearchFilter] = useState('')
  const [activeCategoryTab, setActiveCategoryTab] = useState<string>('all')
  const [availableSlots, setAvailableSlots] = useState<PublicSlotItem[]>([])
  const [loadingSlots, setLoadingSlots] = useState(false)
  const [slotRefreshKey, setSlotRefreshKey] = useState(0)
  const [displayedMonth, setDisplayedMonth] = useState<Date>(() => new Date())

  // Release any leftover uncommitted hold from an abandoned/backed-out checkout
  // so the same customer is never locked out of re-booking their own selected slot.
  useEffect(() => {
    let active = true
    void releasePendingBookingHold().then((released) => {
      if (active && released) {
        setSlotRefreshKey((k) => k + 1)
      }
    })
    return () => {
      active = false
    }
  }, [])

  const guestBookingDisabled =
    selectedService?.allowGuestBooking === 'disabled' && !sessionData?.user
  const loginPath = `/${(appSettings?.loginSlug || 'login').trim().replace(/^\/+/, '')}`
  const bookingPagePath = `/${(appSettings?.bookingSlug || 'booking').trim().replace(/^\/+/, '')}`
  const signInCallbackPath = signInCallbackUrl || bookingPagePath
  const isServiceLocked = Boolean(lockService && (initialService || selectedService))
  const minStepIndex = isServiceLocked ? activeSteps.indexOf(initialUnlockedStep) : 0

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
  const nowForUtc = new Date()
  const utcToday = new Date(
    nowForUtc.getUTCFullYear(),
    nowForUtc.getUTCMonth(),
    nowForUtc.getUTCDate(),
  )

  // Real-time live availability fetch when date, selected resource, or service changes
  useEffect(() => {
    if (!selectedDate || !selectedService) {
      setAvailableSlots([])
      return
    }

    const year = selectedDate.getFullYear()
    const month = String(selectedDate.getMonth() + 1).padStart(2, '0')
    const day = String(selectedDate.getDate()).padStart(2, '0')
    const dateStr = `${year}-${month}-${day}`

    let isMounted = true
    setLoadingSlots(true)

    getPublicSlotsAction({
      serviceId: selectedService.id,
      resourceId: selectedResource?.id ? String(selectedResource.id) : null,
      date: dateStr,
      serviceDuration: selectedService.duration || 60,
    })
      .then((res) => {
        if (!isMounted) return
        if (res.success && Array.isArray(res.slots)) {
          setAvailableSlots(res.slots)

          // If current selected time is no longer available for this resource/date, clear it
          setSelectedTime((curr) => {
            const isStillAvailable = res.slots.some(
              (s) => s.time === curr && s.status === 'available',
            )
            return isStillAvailable ? curr : null
          })
        } else {
          setAvailableSlots([])
        }
      })
      .catch(() => {
        if (isMounted) setAvailableSlots([])
      })
      .finally(() => {
        if (isMounted) setLoadingSlots(false)
      })

    return () => {
      isMounted = false
    }
  }, [
    selectedDate,
    selectedResource?.id,
    selectedService?.id,
    selectedService?.duration,
    slotRefreshKey,
  ])

  // Monthly availability fetch: marks calendar days as available/unavailable
  useEffect(() => {
    if (!selectedService?.id) {
      setMonthAvailability(null)
      return
    }
    const controller = new AbortController()
    setLoadingMonthAvailability(true)

    const year = displayedMonth.getFullYear()
    const month = String(displayedMonth.getMonth() + 1).padStart(2, '0')
    const monthStr = `${year}-${month}`

    const params = new URLSearchParams({ serviceId: String(selectedService.id), month: monthStr })
    if (selectedResource?.id) params.set('resourceId', String(selectedResource.id))
    if (locale) params.set('locale', locale)

    fetch(`/api/availability/monthly?${params.toString()}`, { signal: controller.signal })
      .then((res) => res.json())
      .then((data: any) => {
        if (data?.success) setMonthAvailability(data.days)
      })
      .catch(() => setMonthAvailability(null))
      .finally(() => setLoadingMonthAvailability(false))

    return () => controller.abort()
  }, [selectedService?.id, selectedResource?.id, displayedMonth, locale])

  // Dynamically group only available slots into Morning, Afternoon, Evening
  const activePeriods = useMemo(() => {
    if (!availableSlots || availableSlots.length === 0) return []

    const morning = availableSlots.filter((s) => {
      const h = parseInt(s.time.split(':')[0], 10)
      return h < 12
    })
    const afternoon = availableSlots.filter((s) => {
      const h = parseInt(s.time.split(':')[0], 10)
      return h >= 12 && h < 17
    })
    const evening = availableSlots.filter((s) => {
      const h = parseInt(s.time.split(':')[0], 10)
      return h >= 17
    })

    return [
      {
        id: 'morning',
        label: { en: 'Morning', ar: 'الصباح' },
        icon: SunIcon,
        slots: morning,
      },
      {
        id: 'afternoon',
        label: { en: 'Afternoon', ar: 'بعد الظهر' },
        icon: Sunset,
        slots: afternoon,
      },
      {
        id: 'evening',
        label: { en: 'Evening', ar: 'المساء' },
        icon: MoonIcon,
        slots: evening,
      },
    ].filter((p) => p.slots.length > 0)
  }, [availableSlots])

  // Derive unique category tabs from services data
  const categoryTabs = useMemo((): CategoryTab[] | null => {
    const categoryMap = new Map<
      string,
      { id: string; name?: string | Record<string, string>; slug?: string }
    >()

    for (const svc of allServices) {
      const cat = svc.category
      if (cat && typeof cat === 'object' && 'id' in cat && cat.id) {
        if (!categoryMap.has(String(cat.id))) {
          categoryMap.set(
            String(cat.id),
            cat as { id: string; name?: string | Record<string, string>; slug?: string },
          )
        }
      }
    }

    if (categoryMap.size === 0) return null

    const allLabel =
      t('booking.allCategories') !== 'booking.allCategories' ? t('booking.allCategories') : 'All'

    const tabs: CategoryTab[] = [{ id: 'all', label: allLabel }]

    for (const [id, cat] of categoryMap) {
      let label = 'Unnamed'
      if (cat.name) {
        if (typeof cat.name === 'object') {
          label =
            (cat.name as Record<string, string>)[locale] ??
            (cat.name as Record<string, string>)['en'] ??
            (cat.name as Record<string, string>)['ar'] ??
            'Unnamed'
        } else {
          label = cat.name
        }
      } else if (cat.slug) {
        label = cat.slug
      }
      tabs.push({ id, label })
    }

    return tabs
  }, [allServices, locale, t])

  // Filter services by search and business type tab
  const filteredServices = useMemo(() => {
    const filterLower = searchFilter.toLowerCase()
    return allServices.filter((s) => {
      const nameStr = getLocalizedText(s.name, locale).toLowerCase()
      const descStr = getLocalizedText(s.shortDescription, locale).toLowerCase()
      const matchesSearch =
        !searchFilter || nameStr.includes(filterLower) || descStr.includes(filterLower)
      let matchesCategory = true
      if (activeCategoryTab !== 'all') {
        const catId =
          s.category && typeof s.category === 'object' && 'id' in s.category
            ? String(s.category.id)
            : typeof s.category === 'string'
              ? s.category
              : null
        matchesCategory = catId === activeCategoryTab
      }
      return matchesSearch && matchesCategory
    })
  }, [allServices, searchFilter, activeCategoryTab, locale])

  // Filter resources available for this service
  const availableResources = useMemo(() => {
    if (!selectedService) return allResources
    return allResources.filter((res) => {
      if (!res.services || res.services.length === 0) return true
      return res.services.some((s: any) => {
        const sId = typeof s === 'object' ? s?.id : s
        return String(sId) === String(selectedService.id)
      })
    })
  }, [selectedService, allResources])

  // Calculate pricing breakdown consistently across all 4 payment modes
  const pricing = useMemo(
    () =>
      computeServiceBookingPricing({
        service: selectedService,
        activeCurrency,
        resolvePrice,
      }),
    [selectedService, activeCurrency, resolvePrice],
  )

  // Validation
  const canProceed = useMemo(() => {
    if (!selectedService || !pricing.currencyAvailable) {
      return false
    }
    switch (step) {
      case 'service':
        return true
      case 'resource':
        return true // Selecting a specific staff/resource is optional ("Any Available" allowed)
      case 'datetime':
        return !!selectedDate && !!selectedTime
      case 'info':
        return (
          !guestBookingDisabled &&
          !!bookingInfo.name.trim() &&
          !!bookingInfo.email.trim() &&
          bookingInfo.email.includes('@')
        )
      case 'confirm':
        return !guestBookingDisabled
    }
  }, [
    step,
    selectedService,
    pricing.currencyAvailable,
    selectedDate,
    selectedTime,
    bookingInfo,
    guestBookingDisabled,
  ])

  const disabledDays = useMemo(() => {
    const matchers: (Date | { before: Date })[] = [{ before: utcToday }]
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

  const goNext = useCallback(() => {
    const idx = activeSteps.indexOf(step)
    if (idx !== -1 && idx < activeSteps.length - 1) {
      setStep(activeSteps[idx + 1] as WizardStep)
    }
  }, [activeSteps, step])

  const goBack = useCallback(() => {
    const idx = activeSteps.indexOf(step)
    if (idx > minStepIndex) {
      setStep(activeSteps[idx - 1] as WizardStep)
    }
  }, [activeSteps, step, minStepIndex])

  // Final Action: Process booking or initiate direct payment checkout
  const handleConfirm = useCallback(async () => {
    if (!selectedService || !selectedDate || !selectedTime) return
    if (!pricing.currencyAvailable) {
      setError(
        locale === 'ar'
          ? `هذه الخدمة غير متاحة للشراء بعملة ${pricing.currency} حالياً. يرجى تغيير العملة أو اختيار خدمة أخرى.`
          : `This service is not available in ${pricing.currency}. Please switch currency or select another service.`,
      )
      return
    }
    if (guestBookingDisabled) {
      setError(
        locale === 'ar'
          ? 'يتطلب حجز هذه الخدمة تسجيل الدخول أولاً.'
          : 'Please sign in to book this service.',
      )
      return
    }
    setSubmitting(true)
    setError(null)
    let acquiredHoldToken: string | undefined

    try {
      // Ensure any prior uncommitted hold in this session is released before creating a booking or new hold
      await releasePendingBookingHold()

      const year = selectedDate.getFullYear()
      const month = String(selectedDate.getMonth() + 1).padStart(2, '0')
      const day = String(selectedDate.getDate()).padStart(2, '0')
      const [hours, minutes] = selectedTime.split(':')
      const startTimeIso = `${year}-${month}-${day}T${hours}:${minutes}:00.000Z`

      const durationMinutes = selectedService.duration || 60
      const endTimeIso = new Date(
        new Date(startTimeIso).getTime() + durationMinutes * 60 * 1000,
      ).toISOString()

      // Flow A: Free or Pay on Arrival — create confirmed booking via server action & redirect
      if (!pricing.requiresOnlineCheckout) {
        const result = await finalizeBookingAction({
          serviceId: selectedService.id,
          resourceId: selectedResource?.id || undefined,
          startTime: startTimeIso,
          endTime: endTimeIso,
          guestName: bookingInfo.name,
          guestEmail: bookingInfo.email,
          guestPhone: bookingInfo.phone || undefined,
          guestsCount: bookingInfo.guestsCount,
          notes: bookingInfo.notes || undefined,
          amountPaid: 0,
          remainingBalance: pricing.balanceDue,
          isDeposit: false,
          paymentMethod: 'free',
          currency: pricing.currency,
        })

        if (!result || !result.success) {
          throw new Error(result?.message || 'Could not complete reservation. Please try again.')
        }

        const resId = result.reservationId || 'CONFIRMED'
        const displayRef = result.reference || resId

        if (typeof window !== 'undefined') {
          try {
            // Clear any abandoned paid-checkout booking state so OrderConfirmation does not replay it
            sessionStorage.removeItem(PENDING_BOOKING_STORAGE_KEY)
            sessionStorage.setItem(
              CONFIRMED_BOOKING_STORAGE_KEY,
              JSON.stringify({
                id: displayRef,
                reservationId: resId,
                serviceName: getLocalizedText(selectedService.name, locale) || 'Booked Service',
                resourceName:
                  getLocalizedText(result.resourceName, locale) ||
                  getLocalizedText(selectedResource?.name, locale) ||
                  undefined,
                startTime: startTimeIso,
                endTime: endTimeIso,
                guestName: bookingInfo.name,
                guestEmail: bookingInfo.email,
                guestPhone: bookingInfo.phone || undefined,
                status: 'confirmed',
                paymentMode: pricing.mode,
                paymentStatus:
                  result.reservation?.paymentStatus || (pricing.isPayOnArrival ? 'unpaid' : 'free'),
                amountPaid: result.reservation?.amountPaid ?? 0,
                remainingBalance: result.reservation?.remainingBalance ?? pricing.balanceDue,
                currency: pricing.currency,
              }),
            )
          } catch {}
        }

        // Redirect to configurable confirmation page with the reservation ID and type as query param
        const slug = (confirmationSlug || 'order-confirmation').trim().replace(/^\/+/, '')
        router.push(`/${slug}?type=booking&id=${encodeURIComponent(resId)}`)
        return
      }

      // Flow B: Paid Booking (Full or Deposit) -> Direct Checkout
      const localizedServiceName = getLocalizedText(selectedService.name, locale) || 'Service'
      const localizedResourceName = getLocalizedText(selectedResource?.name, locale) || undefined
      const matchedSlot = availableSlots.find((s) => s.time === selectedTime)
      const holdResourceId = selectedResource?.id || matchedSlot?.availableResourceId || undefined

      const holdRes = await fetch('/api/reserve/hold', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service: selectedService.id,
          resource: holdResourceId,
          startTime: startTimeIso,
          endTime: endTimeIso,
          ttlMinutes: 5,
        }),
      })

      const holdData = await holdRes.json().catch(() => ({}))
      if (!holdRes.ok) {
        throw new Error(formatSlotHoldError(holdData, locale))
      }

      const parsedHold = parseSlotHoldResponse(holdData)
      if (!parsedHold.hasHold) {
        throw new Error(formatSlotHoldError(holdData, locale))
      }
      const holdToken = parsedHold.token
      acquiredHoldToken = holdToken
      const holdId = parsedHold.holdId

      const amountToChargeSmallest = pricing.isDeposit
        ? pricing.depositAmountSmallest
        : pricing.fullPriceSmallest
      const amountToChargeMajor = pricing.isDeposit ? pricing.depositAmount : pricing.fullPrice

      const isShippable = Boolean(
        (selectedService as any).shippable ?? (selectedService as any).requiresShipping ?? false,
      )

      const checkoutLineItems = [
        {
          id: String(selectedService.id),
          collection: 'services',
          docId: String(selectedService.id),
          title: `${localizedServiceName}${pricing.isDeposit ? ' (Deposit)' : ''}`,
          price: amountToChargeSmallest,
          quantity: 1,
          isDeposit: pricing.isDeposit,
          shippable: isShippable,
          requiresShipping: isShippable,
        },
      ]
      if (typeof replaceCartItems === 'function') {
        replaceCartItems(checkoutLineItems)
      } else {
        addToCart(checkoutLineItems)
      }

      startCheckout({
        currency: pricing.currency.toLowerCase(),
        taxes: [],
        label: `${localizedServiceName} - ${bookingInfo.name}`,
        isSubscription: false,
        metadata: {
          customerEmail: bookingInfo.email,
          recipientName: bookingInfo.name,
          phone: bookingInfo.phone,
          serviceId: String(selectedService.id),
          resourceId: holdResourceId ? String(holdResourceId) : '',
          bookingServiceName: localizedServiceName,
          bookingResourceName: localizedResourceName || '',
          bookingStartTime: startTimeIso,
          bookingEndTime: endTimeIso,
          bookingDuration: String(durationMinutes),
          bookingGuestsCount: String(bookingInfo.guestsCount || 1),
          bookingPaymentMode: pricing.mode,
          bookingFullPriceSmallest: String(pricing.fullPriceSmallest),
          bookingRemainingBalanceSmallest: String(pricing.balanceDueSmallest),
        },
      })

      if (typeof window !== 'undefined') {
        sessionStorage.setItem(
          PENDING_BOOKING_STORAGE_KEY,
          JSON.stringify({
            ...(holdId ? { holdId } : {}),
            holdToken,
            serviceId: selectedService.id,
            serviceName: localizedServiceName,
            resourceId: selectedResource?.id ?? holdResourceId,
            resourceName: localizedResourceName,
            duration: durationMinutes,
            startTime: startTimeIso,
            endTime: endTimeIso,
            guestName: bookingInfo.name,
            guestEmail: bookingInfo.email,
            guestPhone: bookingInfo.phone,
            guestsCount: bookingInfo.guestsCount,
            notes: bookingInfo.notes,
            paymentMode: pricing.mode,
            fullPrice: pricing.fullPrice,
            fullPriceSmallest: pricing.fullPriceSmallest,
            amountPaid: amountToChargeMajor,
            amountPaidSmallest: amountToChargeSmallest,
            remainingBalance: pricing.balanceDue,
            remainingBalanceSmallest: pricing.balanceDueSmallest,
            isDeposit: pricing.isDeposit,
            shippable: isShippable,
            currency: pricing.currency,
          }),
        )
      }

      const normalizedCheckoutSlug = (checkoutSlug || 'checkout').trim().replace(/^\/+/, '')
      router.push(`/${normalizedCheckoutSlug}`)
    } catch (err: any) {
      if (acquiredHoldToken) {
        await releaseHoldByToken(acquiredHoldToken)
        if (typeof window !== 'undefined') {
          try {
            sessionStorage.removeItem(PENDING_BOOKING_STORAGE_KEY)
          } catch {}
        }
      }
      setError(err?.message || 'An unexpected error occurred while processing your booking.')
      setSubmitting(false)
    }
  }, [
    selectedService,
    selectedResource,
    selectedDate,
    selectedTime,
    bookingInfo,
    pricing,
    addToCart,
    startCheckout,
    router,
    confirmationSlug,
    checkoutSlug,
    locale,
    guestBookingDisabled,
    availableSlots,
  ])

  return (
    <div className={cn('w-full', className)} dir={dir}>
      {/* ── Scoped Styles for Calendar Theme Integration ─────────── */}
      <style jsx global>{`
        .rdp-asaas {
          --rdp-accent-color: var(--primary);
          --rdp-accent-background-color: color-mix(in oklch, var(--primary) 15%, transparent);
          margin: 0;
          font-family: inherit;
        }
        .rdp-asaas .rdp-month_caption {
          font-weight: 800;
          font-size: 1rem;
          color: var(--foreground);
        }
        .rdp-asaas .rdp-weekday {
          font-weight: 700;
          font-size: 0.75rem;
          color: var(--muted-foreground);
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }
        .rdp-asaas .rdp-day {
          height: 40px;
          width: 40px;
        }
        .rdp-asaas .rdp-day_button {
          border-radius: 0.85rem;
          font-size: 0.85rem;
          font-weight: 600;
          transition: all 0.15s ease;
        }
        .rdp-asaas .rdp-day_button:hover:not([disabled]) {
          background-color: color-mix(in oklch, var(--primary) 15%, transparent);
          color: var(--primary);
        }
        .rdp-asaas .rdp-selected .rdp-day_button {
          background-color: var(--primary) !important;
          color: var(--primary-foreground) !important;
          font-weight: 800 !important;
          box-shadow: 0 4px 16px 0 color-mix(in oklch, var(--primary) 35%, transparent);
        }
        .rdp-asaas .rdp-today:not(.rdp-selected) .rdp-day_button {
          border: 2px solid var(--primary);
          color: var(--primary);
          font-weight: 800;
        }
        .rdp-asaas .rdp-button_next,
        .rdp-asaas .rdp-button_previous {
          border-radius: 0.85rem;
          border: 1px solid var(--border);
          background-color: var(--card);
          color: var(--foreground);
          transition: all 0.15s ease;
        }
        .rdp-asaas .rdp-button_next:hover,
        .rdp-asaas .rdp-button_previous:hover {
          background-color: color-mix(in oklch, var(--primary) 12%, transparent);
          color: var(--primary);
        }
      `}</style>

      {/* ── Page Header & Step Tracker ──────────────────────────────── */}
      <div className="border-b border-border/60 bg-card/85 backdrop-blur-xl sticky top-0 z-20 shadow-sm">
        <div className="container mx-auto max-w-4xl px-4 py-5 sm:px-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-3.5">
              <div className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary border border-primary/20 shadow-sm">
                <CalendarCheckIcon className="size-6 text-primary" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-black text-foreground tracking-tight">
                  {t('booking.bookAppointment') !== 'booking.bookAppointment'
                    ? t('booking.bookAppointment')
                    : 'Online Booking & Scheduling'}
                </h1>
                {/* When a service is locked/pre-selected show a prominent service identity chip;
                    otherwise show the generic "choose your service" hint */}
                {isServiceLocked && selectedService ? (
                  <div className="flex items-center gap-2 mt-1.5">
                    {selectedService.thumbnail && (
                      <div className="size-6 shrink-0 overflow-hidden rounded-lg border border-border/60">
                        <MediaRenderer
                          src={selectedService.thumbnail}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    )}
                    <span className="text-sm font-extrabold text-foreground">
                      {getLocalizedText(selectedService.name, locale)}
                    </span>
                    {selectedService.duration && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary border border-primary/20 px-2 py-0.5 text-[11px] font-bold">
                        <ClockIcon className="size-3" />
                        {selectedService.duration}
                        {locale === 'ar' ? ' دقيقة' : ' min'}
                      </span>
                    )}
                    {selectedService.badge && (
                      <span className="inline-flex items-center rounded-full bg-muted/70 text-muted-foreground border border-border/50 px-2 py-0.5 text-[11px] font-bold">
                        {getLocalizedText(selectedService.badge, locale)}
                      </span>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground font-medium">
                    {selectedService
                      ? getLocalizedText(selectedService.name, locale)
                      : t('booking.selectServiceFirst') !== 'booking.selectServiceFirst'
                        ? t('booking.selectServiceFirst')
                        : 'Choose your service to get started'}
                  </p>
                )}
              </div>
            </div>

            {/* Price & Payment Method — prominent when service is selected */}
            {selectedService && (
              <div
                className={cn(
                  'flex flex-col items-end gap-1.5 rounded-2xl px-4 py-3 border backdrop-blur-md shadow-sm shrink-0',
                  !pricing.currencyAvailable
                    ? 'bg-amber-500/10 border-amber-500/30'
                    : 'bg-primary/5 border-primary/20',
                )}
              >
                {/* Price — large and bold */}
                <div className="flex items-center gap-2">
                  <CreditCard className="size-4 text-primary shrink-0" />
                  <span
                    className={cn(
                      'text-base font-black leading-none',
                      !pricing.currencyAvailable
                        ? 'text-amber-800 dark:text-amber-200'
                        : 'text-foreground',
                    )}
                  >
                    {!pricing.currencyAvailable
                      ? locale === 'ar'
                        ? `غير متاح بـ ${pricing.currency}`
                        : `Unavailable (${pricing.currency})`
                      : pricing.isFree
                        ? t('booking.free') !== 'booking.free'
                          ? t('booking.free')
                          : 'Free'
                        : `${pricing.currency} ${pricing.fullPrice.toFixed(2)}`}
                  </span>
                </div>

                {/* Payment method — colour-coded pill */}
                {pricing.currencyAvailable && (
                  <span
                    className={cn(
                      'text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border',
                      pricing.isPayOnArrival
                        ? 'bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/25'
                        : pricing.isDeposit
                          ? 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/25'
                          : pricing.isFullPayment
                            ? 'bg-primary/15 text-primary border-primary/25'
                            : 'bg-green-500/15 text-green-700 dark:text-green-400 border-green-500/25',
                    )}
                  >
                    {pricing.isPayOnArrival
                      ? locale === 'ar'
                        ? 'الدفع عند الحضور'
                        : 'Pay on Arrival'
                      : pricing.isDeposit
                        ? t('booking.deposit') !== 'booking.deposit'
                          ? t('booking.deposit')
                          : locale === 'ar'
                            ? 'دفعة مقدمة مطلوبة'
                            : 'Deposit Required'
                        : pricing.isFullPayment
                          ? locale === 'ar'
                            ? 'الدفع أونلاين'
                            : 'Pay Online'
                          : locale === 'ar'
                            ? 'بدون دفع مسبق'
                            : 'No Payment Required'}
                  </span>
                )}
              </div>
            )}
          </div>

          <StepIndicator
            steps={activeSteps}
            currentStep={step}
            t={t}
            stepLabels={stepLabels}
            pageId={pageId}
            blockId={blockId}
            locale={locale}
          />
        </div>
      </div>

      {/* ── Main Wizard Card Container ──────────────────────────────── */}
      <div className="container mx-auto max-w-4xl px-4 pt-6 pb-2 sm:px-6 sm:pt-8 sm:pb-3 md:pb-2">
        <div className="relative overflow-hidden rounded-3xl border border-border/80 bg-card/95 shadow-2xl backdrop-blur-2xl transition-all">
          {/* Subtle Ambient Glow inside Card */}
          <div
            className="absolute -top-32 -end-32 size-96 rounded-full blur-3xl opacity-20 pointer-events-none"
            style={{ backgroundColor: 'var(--primary)' }}
          />
          <div
            className="absolute -bottom-32 -start-32 size-96 rounded-full blur-3xl opacity-15 pointer-events-none"
            style={{ backgroundColor: 'var(--primary)' }}
          />

          {/* ── STEP 1: Service Selection ──────────────────────────── */}
          {step === 'service' && (
            <div className="p-6 sm:p-8 flex flex-col gap-6 relative z-10">
              <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
                <div>
                  <h2 className="text-xl font-heading font-extrabold text-foreground tracking-tight">
                    {t('booking.selectService') !== 'booking.selectService'
                      ? t('booking.selectService')
                      : '1. Select a Service'}
                  </h2>
                  <p className="text-xs text-muted-foreground mt-1">
                    {t('booking.selectServiceDesc') !== 'booking.selectServiceDesc'
                      ? t('booking.selectServiceDesc')
                      : 'Choose the treatment, consultation, or service package you wish to book'}
                  </p>
                </div>

                {/* Search Bar */}
                <div className="relative w-full sm:w-64">
                  <SearchIcon className="absolute start-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                  <AsaasInput
                    type="text"
                    value={searchFilter}
                    onChange={(e) => setSearchFilter(e.target.value)}
                    placeholder={
                      t('booking.searchServices') !== 'booking.searchServices'
                        ? t('booking.searchServices')
                        : 'Search services…'
                    }
                    className="ps-8"
                  />
                </div>
              </div>

              {/* Category Filter Pills */}
              {categoryTabs && categoryTabs.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1 text-xs scrollbar-none">
                  {categoryTabs.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveCategoryTab(tab.id)}
                      className={cn(
                        'rounded-2xl px-4 py-2 font-extrabold transition-all whitespace-nowrap',
                        activeCategoryTab === tab.id
                          ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/25 scale-105'
                          : 'bg-muted/60 text-muted-foreground hover:text-foreground hover:bg-muted border border-border/60',
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Services List Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[480px] overflow-y-auto p-1">
                {filteredServices.length > 0 ? (
                  filteredServices.map((svc) => {
                    const isSelected = selectedService?.id === svc.id
                    const svcBadge = getLocalizedText(svc.badge, locale)
                    const svcName = getLocalizedText(svc.name, locale) || 'Untitled Service'
                    const svcShortDesc = getLocalizedText(svc.shortDescription, locale)
                    return (
                      <button
                        key={String(svc.id)}
                        type="button"
                        onClick={() => setSelectedService(svc)}
                        className={cn(
                          'group relative flex items-start gap-4 rounded-3xl border p-4 sm:p-5 text-start transition-all duration-200',
                          isSelected
                            ? 'border-primary bg-primary/5 shadow-md shadow-primary/10 ring-2 ring-primary/30'
                            : 'border-border/80 bg-card hover:border-primary/50 hover:bg-muted/30',
                        )}
                      >
                        {/* Media */}
                        <div className="size-16 sm:size-20 shrink-0 overflow-hidden rounded-2xl bg-muted/60 border border-border/60">
                          {svc.thumbnail ? (
                            <MediaRenderer
                              src={svc.thumbnail}
                              className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-muted-foreground/40">
                              <PackageIcon className="size-7" />
                            </div>
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap mb-1">
                            {svcBadge && (
                              <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-extrabold text-primary border border-primary/20">
                                {svcBadge}
                              </span>
                            )}
                            <p className="font-heading font-extrabold text-sm text-foreground truncate">
                              {svcName}
                            </p>
                          </div>

                          {svcShortDesc && (
                            <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed mb-3 theme-body-text opacity-85">
                              {svcShortDesc}
                            </p>
                          )}

                          <div className="flex items-center justify-between gap-2 mt-auto text-xs pt-1.5 border-t border-border/50">
                            {svc.duration && (
                              <span className="inline-flex items-center gap-1 text-muted-foreground font-semibold">
                                <ClockIcon className="size-3.5 text-primary" />
                                {svc.duration} min
                              </span>
                            )}

                            {(() => {
                              const svcPricing = computeServiceBookingPricing({
                                service: svc,
                                activeCurrency,
                                resolvePrice,
                              })
                              return (
                                <span className="inline-flex items-center gap-1.5 font-heading font-extrabold text-primary text-sm">
                                  {svcPricing.isFree ? (
                                    <span className="text-emerald-600 dark:text-emerald-400">
                                      {t('booking.free') !== 'booking.free'
                                        ? t('booking.free')
                                        : 'Free'}
                                    </span>
                                  ) : !svcPricing.currencyAvailable ? (
                                    <span className="text-xs font-bold text-amber-700 dark:text-amber-300">
                                      {locale === 'ar'
                                        ? `غير متوفرة (${svcPricing.currency})`
                                        : `Unavailable (${svcPricing.currency})`}
                                    </span>
                                  ) : (
                                    <>
                                      <Price doc={svc} />
                                      {svcPricing.isPayOnArrival && (
                                        <span className="rounded-md bg-amber-500/15 border border-amber-500/25 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                                          {t('booking.payOnArrival') !== 'booking.payOnArrival'
                                            ? t('booking.payOnArrival')
                                            : locale === 'ar'
                                              ? 'عند الحضور'
                                              : 'Pay on Arrival'}
                                        </span>
                                      )}
                                      {svcPricing.isDeposit && (
                                        <span className="rounded-md bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold text-primary">
                                          {t('booking.deposit') !== 'booking.deposit'
                                            ? t('booking.deposit')
                                            : 'Deposit'}
                                        </span>
                                      )}
                                    </>
                                  )}
                                </span>
                              )
                            })()}
                          </div>
                        </div>

                        {isSelected && (
                          <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
                            <CheckIcon className="size-4 stroke-[3]" />
                          </div>
                        )}
                      </button>
                    )
                  })
                ) : (
                  <div className="col-span-2 py-12 text-center text-muted-foreground text-sm">
                    {t('booking.noServicesFound') !== 'booking.noServicesFound'
                      ? t('booking.noServicesFound')
                      : 'No services found matching your criteria.'}
                  </div>
                )}
              </div>

              {selectedService && !pricing.currencyAvailable && (
                <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs font-semibold text-amber-800 dark:text-amber-200">
                  {locale === 'ar'
                    ? `هذه الخدمة غير مسعّرة بعملة ${pricing.currency} حالياً. يرجى تغيير العملة من القائمة أو اختيار خدمة أخرى.`
                    : `This service is not priced in ${pricing.currency}. Please switch your currency or choose another service.`}
                </div>
              )}
            </div>
          )}

          {/* ── STEP 2: Resource / Staff Selection ─────────────────── */}
          {allowResourceSelection && step === 'resource' && (
            <div className="p-6 sm:p-8 flex flex-col gap-6 relative z-10">
              <div>
                <h2 className="text-xl font-heading font-extrabold text-foreground tracking-tight">
                  {t('booking.selectStaff') !== 'booking.selectStaff'
                    ? t('booking.selectStaff')
                    : '2. Select Specialist or Resource'}
                </h2>
                <p className="text-xs text-muted-foreground mt-1">
                  {t('booking.selectStaffDesc') !== 'booking.selectStaffDesc'
                    ? t('booking.selectStaffDesc')
                    : 'Choose your preferred physician, stylist, consultant, or room — or select "Any Available"'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Any Available Option */}
                <button
                  type="button"
                  onClick={() => setSelectedResource(null)}
                  className={cn(
                    'flex items-center gap-4 rounded-3xl border p-4 sm:p-5 text-start transition-all duration-200',
                    selectedResource === null
                      ? 'border-primary bg-primary/5 shadow-md shadow-primary/10 ring-2 ring-primary/30'
                      : 'border-border/80 bg-card hover:border-primary/50 hover:bg-muted/30',
                  )}
                >
                  <div className="flex size-14 items-center justify-center rounded-2xl shrink-0 bg-primary/10 text-primary border border-primary/20 shadow-sm">
                    <Sparkles className="size-7 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-heading font-extrabold text-sm text-foreground">
                      {t('booking.anyAvailableStaff') !== 'booking.anyAvailableStaff'
                        ? t('booking.anyAvailableStaff')
                        : 'Any Available Specialist'}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5 theme-body-text opacity-85">
                      {t('booking.maximumAvailability') !== 'booking.maximumAvailability'
                        ? t('booking.maximumAvailability')
                        : 'Optimizes scheduling for fastest availability'}
                    </p>
                  </div>
                  {selectedResource === null && (
                    <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
                      <CheckIcon className="size-4 stroke-[3]" />
                    </div>
                  )}
                </button>

                {/* Specific Resources */}
                {availableResources.map((res) => {
                  const isSelected = selectedResource?.id === res.id
                  const resName = getLocalizedText(res.name, locale) || 'Specialist'
                  const resTitle = getLocalizedText(res.title, locale)
                  const resLocation = getLocalizedText(res.location, locale)
                  return (
                    <button
                      key={String(res.id)}
                      type="button"
                      onClick={() => setSelectedResource(res)}
                      className={cn(
                        'flex items-center gap-4 rounded-3xl border p-4 sm:p-5 text-start transition-all duration-200',
                        isSelected
                          ? 'border-primary bg-primary/5 shadow-md shadow-primary/10 ring-2 ring-primary/30'
                          : 'border-border/80 bg-card hover:border-primary/50 hover:bg-muted/30',
                      )}
                    >
                      <div className="size-14 shrink-0 overflow-hidden rounded-2xl bg-muted/60 border border-border/60">
                        {res.avatar ? (
                          <MediaRenderer src={res.avatar} className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full items-center justify-center text-muted-foreground/50">
                            <UserIcon className="size-6" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-heading font-extrabold text-sm text-foreground truncate">
                          {resName}
                        </p>
                        {resTitle && (
                          <p className="text-xs text-primary font-bold truncate mt-0.5">
                            {resTitle}
                          </p>
                        )}
                        {resLocation && (
                          <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-1">
                            <MapPin className="size-3 text-muted-foreground/70" />
                            {resLocation}
                          </p>
                        )}
                      </div>
                      {isSelected && (
                        <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
                          <CheckIcon className="size-4 stroke-[3]" />
                        </div>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* ── STEP 3: Date & Time ─────────────────────────────────── */}
          {step === 'datetime' && (
            <div className="p-6 sm:p-8 flex flex-col gap-6 relative z-10">
              <div>
                <h2 className="text-xl font-heading font-extrabold text-foreground tracking-tight">
                  {t('booking.selectDateTime') !== 'booking.selectDateTime'
                    ? t('booking.selectDateTime')
                    : `${activeSteps.indexOf('datetime') + 1}. Pick Date & Time Slot`}
                </h2>
                <p className="text-xs text-muted-foreground mt-1">
                  {t('booking.selectDateTimeDesc') !== 'booking.selectDateTimeDesc'
                    ? t('booking.selectDateTimeDesc')
                    : 'Select your preferred appointment date and an available start slot'}
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                {/* Calendar Container */}
                <div className="relative lg:col-span-6 rounded-3xl border border-border/80 bg-card/90 backdrop-blur-md p-6 flex flex-col items-center shadow-lg">
                  {loadingMonthAvailability && (
                    <div className="absolute top-3 end-3 flex items-center justify-center rounded-full bg-primary/10 border border-primary/20 p-1.5 shadow-sm z-10">
                      <LoaderIcon className="size-4 animate-spin text-primary" />
                    </div>
                  )}
                  <DayPicker
                    mode="single"
                    selected={selectedDate}
                    onSelect={setSelectedDate}
                    onMonthChange={setDisplayedMonth}
                    month={displayedMonth}
                    disabled={disabledDays}
                    className="rdp-asaas"
                  />
                </div>

                {/* Time Slots Column */}
                <div className="lg:col-span-6 flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-heading font-extrabold text-sm text-foreground flex items-center gap-2">
                      <div className="flex size-6 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <ClockIcon className="size-3.5 text-primary" />
                      </div>
                      {selectedDate
                        ? `${selectedDate.toLocaleDateString(locale, { weekday: 'short', month: 'short', day: 'numeric' })}`
                        : t('booking.pickDateFirst') !== 'booking.pickDateFirst'
                          ? t('booking.pickDateFirst')
                          : 'Choose a date to view available times'}
                    </h3>
                    {loadingSlots && (
                      <div className="flex items-center gap-1.5 text-xs text-primary font-bold animate-pulse">
                        <LoaderIcon className="size-3 animate-spin" />
                        <span>
                          {t('booking.checkingSlots') !== 'booking.checkingSlots'
                            ? t('booking.checkingSlots')
                            : locale === 'ar'
                              ? 'جارٍ فحص المواعيد...'
                              : 'Checking slots...'}
                        </span>
                      </div>
                    )}
                  </div>

                  {selectedDate ? (
                    <div className="flex flex-col gap-4 max-h-[340px] overflow-y-auto p-1">
                      {loadingSlots ? (
                        <div className="flex flex-col items-center justify-center p-8 gap-2 text-xs text-muted-foreground animate-pulse">
                          <LoaderIcon className="size-5 animate-spin text-primary" />
                          <span>
                            {t('booking.checkingSlots') !== 'booking.checkingSlots'
                              ? t('booking.checkingSlots')
                              : locale === 'ar'
                                ? 'جارٍ فحص المواعيد المتاحة...'
                                : 'Checking available times...'}
                          </span>
                        </div>
                      ) : activePeriods.length > 0 ? (
                        activePeriods.map((period) => {
                          const Icon = period.icon
                          return (
                            <div key={period.id} className="flex flex-col gap-2">
                              <div className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                                <Icon className="size-3.5 text-primary" />
                                <span>{locale === 'ar' ? period.label.ar : period.label.en}</span>
                              </div>

                              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                                {period.slots.map((slot) => {
                                  const isSelected = selectedTime === slot.time
                                  const isBooked = slot.status === 'booked'
                                  const isHolding = slot.status === 'holding'
                                  const isPast = slot.status === 'past'
                                  const isAvailable = slot.status === 'available'
                                  const isDisabled = isBooked || isHolding || isPast || !isAvailable
                                  const displayTimeLabel =
                                    slot.timeRange ||
                                    (slot.endTime ? `${slot.time} - ${slot.endTime}` : slot.time)

                                  return (
                                    <button
                                      key={slot.time}
                                      type="button"
                                      disabled={isDisabled}
                                      onClick={() => !isDisabled && setSelectedTime(slot.time)}
                                      title={
                                        isHolding
                                          ? t('booking.slotHolding') !== 'booking.slotHolding'
                                            ? t('booking.slotHolding')
                                            : locale === 'ar'
                                              ? 'الموعد قيد الدفع حالياً — سيتاح تلقائياً خلال دقائق إذا لم يكتمل الدفع'
                                              : 'Payment in progress for this slot — will be released shortly if not completed'
                                          : isBooked
                                            ? t('booking.slotAlreadyBooked') !==
                                              'booking.slotAlreadyBooked'
                                              ? t('booking.slotAlreadyBooked')
                                              : locale === 'ar'
                                                ? 'هذا الموعد محجوز مسبقاً'
                                                : 'This slot is already booked'
                                            : undefined
                                      }
                                      className={cn(
                                        'relative rounded-xl border py-2.5 px-2 text-xs font-bold transition-all text-center flex items-center justify-center gap-1.5 whitespace-nowrap',
                                        isSelected &&
                                          'border-primary bg-primary text-primary-foreground shadow-lg shadow-primary/25 scale-105 ring-2 ring-primary/30',
                                        !isSelected &&
                                          isAvailable &&
                                          'border-border/80 bg-card text-foreground hover:border-primary/50 hover:bg-primary/5 hover:text-primary cursor-pointer',
                                        isHolding &&
                                          'border-dashed border-amber-500/60 bg-amber-500/[0.08] text-amber-700 dark:text-amber-400 cursor-not-allowed opacity-90',
                                        isBooked &&
                                          'border-dashed border-border/70 bg-muted/40 text-muted-foreground/60 cursor-not-allowed opacity-80',
                                        isPast &&
                                          'border-border/30 bg-muted/20 text-muted-foreground/30 cursor-not-allowed opacity-40',
                                      )}
                                    >
                                      <span
                                        className={cn(
                                          (isBooked || isHolding) && 'line-through opacity-75',
                                        )}
                                      >
                                        {displayTimeLabel}
                                      </span>
                                      {isHolding && (
                                        <HourglassIcon className="size-3 text-amber-500 shrink-0 animate-pulse" />
                                      )}
                                      {isBooked && (
                                        <LockIcon className="size-3 text-muted-foreground/70 shrink-0" />
                                      )}
                                    </button>
                                  )
                                })}
                              </div>
                            </div>
                          )
                        })
                      ) : (
                        <div className="rounded-2xl border border-dashed border-border/80 bg-card/40 p-8 text-center flex flex-col items-center gap-2 text-xs text-muted-foreground">
                          <CalendarIcon className="size-6 text-muted-foreground/40" />
                          <p className="font-medium">
                            {t('booking.noSlotsAvailable') !== 'booking.noSlotsAvailable'
                              ? t('booking.noSlotsAvailable')
                              : locale === 'ar'
                                ? 'لا توجد مواعيد متاحة في هذا اليوم، يُرجى اختيار يوم آخر.'
                                : 'No available slots on this day. Please choose another date.'}
                          </p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-3xl border border-dashed border-border/80 bg-card/40 p-10 text-center flex flex-col items-center gap-3 text-xs text-muted-foreground">
                      <CalendarIcon className="size-8 text-primary/40" />
                      <p>
                        {t('booking.pleaseSelectDate') !== 'booking.pleaseSelectDate'
                          ? t('booking.pleaseSelectDate')
                          : 'Please select a date on the calendar to unlock times.'}
                      </p>
                    </div>
                  )}

                  {/* Guests / Party Size */}
                  {selectedService && (selectedService.maxGuests ?? 1) > 1 && (
                    <div className="mt-2 pt-4 border-t border-border/60 flex items-center justify-between">
                      <label
                        className="text-xs font-bold text-foreground flex items-center gap-2"
                        htmlFor="bw-guests"
                      >
                        <UsersIcon className="size-4 text-primary" />
                        {t('booking.partySize') !== 'booking.partySize'
                          ? t('booking.partySize')
                          : 'Party Size'}
                      </label>
                      <select
                        id="bw-guests"
                        value={bookingInfo.guestsCount}
                        onChange={(e) =>
                          setBookingInfo((p) => ({ ...p, guestsCount: Number(e.target.value) }))
                        }
                        className="rounded-xl border border-border/80 bg-background px-3.5 py-2 text-xs font-bold text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 shadow-sm"
                      >
                        {Array.from(
                          {
                            length:
                              (selectedService.maxGuests || 1) -
                              (selectedService.minGuests || 1) +
                              1,
                          },
                          (_, i) => (selectedService.minGuests || 1) + i,
                        ).map((n) => (
                          <option key={n} value={n}>
                            {n}{' '}
                            {n === 1
                              ? t('booking.guest') !== 'booking.guest'
                                ? t('booking.guest')
                                : 'Guest'
                              : t('booking.guests') !== 'booking.guests'
                                ? t('booking.guests')
                                : 'Guests'}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ── STEP 4: Guest Details ──────────────────────────────── */}
          {step === 'info' && (
            <div className="p-6 sm:p-8 flex flex-col gap-6 relative z-10">
              <div>
                <h2 className="text-xl font-heading font-extrabold text-foreground tracking-tight">
                  {t('booking.yourDetails') !== 'booking.yourDetails'
                    ? t('booking.yourDetails')
                    : `${activeSteps.indexOf('info') + 1}. Your Contact Details`}
                </h2>
                <p className="text-xs text-muted-foreground mt-1">
                  {t('booking.yourDetailsDesc') !== 'booking.yourDetailsDesc'
                    ? t('booking.yourDetailsDesc')
                    : 'We will send appointment reminders, calendar invites, and confirmation receipts to this contact'}
                </p>
              </div>

              {guestBookingDisabled && (
                <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-xs font-semibold text-amber-800 dark:text-amber-200">
                    <LockIcon className="size-4 shrink-0 mt-0.5" />
                    <span>
                      {locale === 'ar'
                        ? 'يتطلب حجز هذه الخدمة تسجيل الدخول إلى حسابك أولاً.'
                        : 'This service requires signing in to your account before booking.'}
                    </span>
                  </div>
                  <AsaasButton
                    href={`${loginPath}?callbackUrl=${encodeURIComponent(signInCallbackPath)}`}
                    variant="primary"
                    size="small"
                    label={locale === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
                    dir={dir}
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {/* Full Name */}
                <div className="flex flex-col gap-1.5">
                  <label
                    className="text-xs font-bold text-foreground flex items-center gap-1.5"
                    htmlFor="bw-info-name"
                  >
                    <UserIcon className="size-3.5 text-primary" />
                    {t('booking.fullName') !== 'booking.fullName'
                      ? t('booking.fullName')
                      : 'Full Name'}
                    <span className="text-destructive ms-0.5">*</span>
                  </label>
                  <AsaasInput
                    id="bw-info-name"
                    type="text"
                    required
                    value={bookingInfo.name}
                    onChange={(e) => setBookingInfo((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. John Doe"
                  />
                </div>

                {/* Email */}
                <div className="flex flex-col gap-1.5">
                  <label
                    className="text-xs font-bold text-foreground flex items-center gap-1.5"
                    htmlFor="bw-info-email"
                  >
                    <MailIcon className="size-3.5 text-primary" />
                    {t('booking.email') !== 'booking.email' ? t('booking.email') : 'Email Address'}
                    <span className="text-destructive ms-0.5">*</span>
                  </label>
                  <AsaasInput
                    id="bw-info-email"
                    type="email"
                    required
                    value={bookingInfo.email}
                    onChange={(e) => setBookingInfo((p) => ({ ...p, email: e.target.value }))}
                    placeholder="e.g. john@example.com"
                  />
                </div>

                {/* Phone */}
                <div className="flex flex-col gap-1.5">
                  <label
                    className="text-xs font-bold text-foreground flex items-center gap-1.5"
                    htmlFor="bw-info-phone"
                  >
                    <PhoneIcon className="size-3.5 text-primary" />
                    {t('booking.phone') !== 'booking.phone'
                      ? t('booking.phone')
                      : 'Mobile Number (for SMS Alerts)'}
                  </label>
                  <AsaasInput
                    id="bw-info-phone"
                    type="tel"
                    value={bookingInfo.phone}
                    onChange={(e) => setBookingInfo((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="e.g. +1 555 123 4567"
                  />
                </div>

                {/* Party Size */}
                {selectedService && (selectedService.maxGuests ?? 1) > 1 && (
                  <div className="flex flex-col gap-1.5">
                    <label
                      className="text-xs font-bold text-foreground flex items-center gap-1.5"
                      htmlFor="bw-info-guests"
                    >
                      <UsersIcon className="size-3.5 text-primary" />
                      {t('booking.partySize') !== 'booking.partySize'
                        ? t('booking.partySize')
                        : 'Party Size'}
                    </label>
                    <AsaasInput
                      id="bw-info-guests"
                      type="number"
                      min={1}
                      value={bookingInfo.guestsCount}
                      onChange={(e) =>
                        setBookingInfo((p) => ({ ...p, guestsCount: Number(e.target.value) }))
                      }
                    />
                  </div>
                )}

                {/* Notes */}
                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <label
                    className="text-xs font-bold text-foreground flex items-center gap-1.5"
                    htmlFor="bw-info-notes"
                  >
                    <FileTextIcon className="size-3.5 text-primary" />
                    {t('booking.specialRequests') !== 'booking.specialRequests'
                      ? t('booking.specialRequests')
                      : 'Special Requests or Notes (optional)'}
                  </label>
                  <textarea
                    id="bw-info-notes"
                    rows={3}
                    value={bookingInfo.notes}
                    onChange={(e) => setBookingInfo((p) => ({ ...p, notes: e.target.value }))}
                    placeholder={
                      t('booking.notesPlaceholder') !== 'booking.notesPlaceholder'
                        ? t('booking.notesPlaceholder')
                        : 'Any medical conditions, preferences, or questions…'
                    }
                    className="rounded-2xl border border-border/80 bg-background/80 px-4 py-3 text-sm text-foreground outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15 resize-none shadow-sm"
                  />
                </div>
              </div>
            </div>
          )}

          {/* ── STEP 5: Confirm & Pay ──────────────────────────────── */}
          {step === 'confirm' && (
            <div className="p-6 sm:p-8 flex flex-col gap-6 relative z-10">
              <div>
                <h2 className="text-xl font-heading font-extrabold text-foreground tracking-tight">
                  {t('booking.reviewBooking') !== 'booking.reviewBooking'
                    ? t('booking.reviewBooking')
                    : `${activeSteps.indexOf('confirm') + 1}. Review & Confirm Booking`}
                </h2>
                <p className="text-xs text-muted-foreground mt-1">
                  {t('booking.reviewBookingDesc') !== 'booking.reviewBookingDesc'
                    ? t('booking.reviewBookingDesc')
                    : 'Please verify your appointment and pricing breakdown before proceeding'}
                </p>
              </div>

              {/* Summary Card */}
              <div className="rounded-3xl border border-border/80 bg-muted/20 backdrop-blur-md overflow-hidden divide-y divide-border/60 shadow-lg">
                {/* Service */}
                <div className="p-4 sm:p-5 flex items-center justify-between">
                  <div className="flex items-center gap-3.5">
                    <div className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary border border-primary/20 shadow-sm shrink-0">
                      <PackageIcon className="size-6 text-primary" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground font-semibold">
                        {t('booking.service') !== 'booking.service'
                          ? t('booking.service')
                          : 'Service'}
                      </p>
                      <p className="font-heading font-extrabold text-sm sm:text-base text-foreground">
                        {getLocalizedText(selectedService?.name, locale) || 'Service'}
                      </p>
                    </div>
                  </div>
                  {selectedService?.duration && (
                    <span className="rounded-xl bg-card border border-border/60 px-3 py-1 text-xs font-bold text-foreground shadow-sm">
                      {selectedService.duration} min
                    </span>
                  )}
                </div>

                {/* Staff / Resource */}
                {allowResourceSelection && (
                  <div className="p-4 sm:p-5 flex items-center justify-between">
                    <div className="flex items-center gap-3.5">
                      <div className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary border border-primary/20 shadow-sm shrink-0">
                        <UserIcon className="size-6 text-primary" />
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground font-semibold">
                          {t('booking.assignedStaff') !== 'booking.assignedStaff'
                            ? t('booking.assignedStaff')
                            : 'Specialist'}
                        </p>
                        <p className="font-heading font-extrabold text-sm sm:text-base text-foreground">
                          {getLocalizedText(selectedResource?.name, locale) ||
                            (t('booking.anyAvailableStaff') !== 'booking.anyAvailableStaff'
                              ? t('booking.anyAvailableStaff')
                              : 'Any Available Specialist')}
                        </p>
                      </div>
                    </div>
                    {selectedResource?.title && (
                      <span className="text-xs text-primary font-extrabold">
                        {getLocalizedText(selectedResource.title, locale)}
                      </span>
                    )}
                  </div>
                )}

                {/* Date & Time */}
                <div className="p-4 sm:p-5 flex items-center justify-between">
                  <div className="flex items-center gap-3.5">
                    <div className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary border border-primary/20 shadow-sm shrink-0">
                      <CalendarIcon className="size-6 text-primary" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground font-semibold">
                        {t('booking.dateTime') !== 'booking.dateTime'
                          ? t('booking.dateTime')
                          : 'Scheduled Slot'}
                      </p>
                      <p className="font-heading font-extrabold text-sm sm:text-base text-foreground">
                        {selectedDate?.toLocaleDateString(locale, {
                          weekday: 'long',
                          month: 'long',
                          day: 'numeric',
                          year: 'numeric',
                        })}{' '}
                        (
                        {availableSlots.find((s) => s.time === selectedTime)?.timeRange ||
                          selectedTime}
                        )
                      </p>
                    </div>
                  </div>
                </div>

                {/* Guest */}
                <div className="p-4 sm:p-5 flex items-center justify-between">
                  <div className="flex items-center gap-3.5">
                    <div className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary border border-primary/20 shadow-sm shrink-0">
                      <MailIcon className="size-6 text-primary" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground font-semibold">
                        {t('booking.guestInfo') !== 'booking.guestInfo'
                          ? t('booking.guestInfo')
                          : 'Patient / Contact'}
                      </p>
                      <p className="font-heading font-bold text-sm text-foreground">
                        {bookingInfo.name} ({bookingInfo.email})
                      </p>
                    </div>
                  </div>
                </div>

                {/* Pricing Breakdown Section */}
                <div className="p-5 sm:p-6 flex flex-col gap-2.5 bg-primary/[0.04] border-t border-border/70">
                  <div className="flex justify-between text-xs sm:text-sm text-muted-foreground">
                    <span>
                      {t('booking.serviceTotal') !== 'booking.serviceTotal'
                        ? t('booking.serviceTotal')
                        : 'Service Total Price'}
                      :
                    </span>
                    <span className="font-extrabold text-foreground">
                      {!pricing.currencyAvailable
                        ? locale === 'ar'
                          ? `غير متاح (${pricing.currency})`
                          : `Unavailable (${pricing.currency})`
                        : pricing.isFree
                          ? t('booking.free') !== 'booking.free'
                            ? t('booking.free')
                            : 'Free'
                          : `${pricing.currency} ${pricing.fullPrice.toFixed(2)}`}
                    </span>
                  </div>

                  {pricing.currencyAvailable && pricing.isPayOnArrival && (
                    <>
                      <div className="flex justify-between text-xs sm:text-sm text-emerald-700 dark:text-emerald-300 font-bold">
                        <span>
                          {t('booking.dueNow') !== 'booking.dueNow'
                            ? t('booking.dueNow')
                            : 'Due Now (Online)'}
                          :
                        </span>
                        <span>{pricing.currency} 0.00</span>
                      </div>
                      <div className="pt-3 mt-1 border-t border-border/60 flex justify-between items-center text-sm sm:text-base font-black text-amber-700 dark:text-amber-300">
                        <span>
                          {t('booking.balanceDueOnArrival') !== 'booking.balanceDueOnArrival'
                            ? t('booking.balanceDueOnArrival')
                            : 'Due on Arrival'}
                          :
                        </span>
                        <span className="text-xl sm:text-2xl font-black">
                          {pricing.currency} {pricing.balanceDue.toFixed(2)}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground pt-1">
                        {locale === 'ar'
                          ? `لا يوجد دفع إلكتروني مطلوب الآن. ستقوم بسداد ${pricing.currency} ${pricing.balanceDue.toFixed(2)} عند الحضور.`
                          : `No online payment is charged now. You will pay ${pricing.currency} ${pricing.balanceDue.toFixed(2)} upon arrival.`}
                      </p>
                    </>
                  )}

                  {pricing.currencyAvailable && pricing.isDeposit && (
                    <>
                      <div className="flex justify-between text-xs sm:text-sm text-primary font-bold">
                        <span>
                          {t('booking.depositDueNow') !== 'booking.depositDueNow'
                            ? t('booking.depositDueNow')
                            : 'Deposit Due Now (Checkout)'}
                          :
                        </span>
                        <span>
                          {pricing.currency} {pricing.depositAmount.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs sm:text-sm text-muted-foreground">
                        <span>
                          {t('booking.balanceDueOnArrival') !== 'booking.balanceDueOnArrival'
                            ? t('booking.balanceDueOnArrival')
                            : 'Remaining Balance (Due on Arrival)'}
                          :
                        </span>
                        <span>
                          {pricing.currency} {pricing.balanceDue.toFixed(2)}
                        </span>
                      </div>
                    </>
                  )}

                  {pricing.currencyAvailable && pricing.requiresOnlineCheckout && (
                    <div className="pt-3 mt-1 border-t border-border/60 flex justify-between items-center text-sm sm:text-base font-black text-foreground">
                      <span className="flex items-center gap-2">
                        <ShieldCheck className="size-4 text-primary" />
                        {t('booking.dueNow') !== 'booking.dueNow'
                          ? t('booking.dueNow')
                          : 'Total Due Now'}
                        :
                      </span>
                      <span className="text-primary text-xl sm:text-2xl font-black">
                        {pricing.currency}{' '}
                        {(pricing.isDeposit ? pricing.depositAmount : pricing.fullPrice).toFixed(2)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {!pricing.currencyAvailable && (
                <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs font-semibold text-amber-800 dark:text-amber-200">
                  {locale === 'ar'
                    ? `هذه الخدمة غير مسعّرة بعملة ${pricing.currency} حالياً. يرجى تغيير العملة للمتابعة.`
                    : `This service is not available in ${pricing.currency}. Please switch currency to complete your booking.`}
                </div>
              )}

              {guestBookingDisabled && (
                <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-xs font-semibold text-amber-800 dark:text-amber-200">
                    <LockIcon className="size-4 shrink-0 mt-0.5" />
                    <span>
                      {locale === 'ar'
                        ? 'يتطلب حجز هذه الخدمة تسجيل الدخول إلى حسابك أولاً.'
                        : 'Please sign in to your account to complete this reservation.'}
                    </span>
                  </div>
                  <AsaasButton
                    href={`${loginPath}?callbackUrl=${encodeURIComponent(signInCallbackPath)}`}
                    variant="primary"
                    size="small"
                    label={locale === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
                    dir={dir}
                  />
                </div>
              )}

              {error && (
                <div className="rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-xs font-bold text-destructive">
                  {error}
                </div>
              )}
            </div>
          )}

          {/* ── Currency Unavailability Guard (Intermediate Steps) ─── */}
          {step !== 'service' &&
            step !== 'confirm' &&
            selectedService &&
            !pricing.currencyAvailable && (
              <div className="mx-6 sm:mx-8 mb-6 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs font-semibold text-amber-800 dark:text-amber-200 relative z-10">
                {isServiceLocked
                  ? locale === 'ar'
                    ? `هذه الخدمة غير مسعّرة بعملة ${pricing.currency} حالياً. يرجى تغيير العملة من القائمة للمتابعة.`
                    : `This service is not priced in ${pricing.currency}. Please switch your currency to continue.`
                  : locale === 'ar'
                    ? `هذه الخدمة غير مسعّرة بعملة ${pricing.currency} حالياً. يرجى تغيير العملة من القائمة أو العودة لاختيار خدمة أخرى.`
                    : `This service is not priced in ${pricing.currency}. Please switch your currency or go back to choose another service.`}
              </div>
            )}

          {/* ── Wizard Navigation Footer ───────────────────────────── */}
          <div className="flex items-center justify-between border-t border-border/60 bg-card/60 backdrop-blur-md px-6 sm:px-8 py-5">
            {activeSteps.indexOf(step) > minStepIndex ? (
              <button
                type="button"
                onClick={goBack}
                disabled={submitting}
                className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-muted-foreground hover:text-foreground transition-colors"
              >
                {isRtl ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
                {t('booking.back') !== 'booking.back' ? t('booking.back') : 'Back'}
              </button>
            ) : (
              <div />
            )}

            {step !== 'confirm' ? (
              <AsaasButton
                onClick={goNext}
                variant="primary"
                size="medium"
                label={
                  t('booking.continue') !== 'booking.continue' ? t('booking.continue') : 'Continue'
                }
                icon={
                  isRtl ? <ChevronLeft className="size-4" /> : <ChevronRight className="size-4" />
                }
                iconPosition="right"
                disabled={!canProceed}
                className="shadow-lg shadow-primary/25"
                dir={dir}
              />
            ) : (
              <AsaasButton
                onClick={handleConfirm}
                variant="primary"
                size="medium"
                label={
                  submitting
                    ? t('booking.processing') !== 'booking.processing'
                      ? t('booking.processing')
                      : 'Processing…'
                    : pricing.isFree || pricing.isPayOnArrival
                      ? t('booking.confirmBooking') !== 'booking.confirmBooking'
                        ? t('booking.confirmBooking')
                        : 'Confirm Booking'
                      : t('booking.proceedToPayment') !== 'booking.proceedToPayment'
                        ? t('booking.proceedToPayment')
                        : 'Proceed to Secure Payment'
                }
                icon={
                  submitting ? (
                    <LoaderIcon className="size-4 animate-spin" />
                  ) : pricing.isFree || pricing.isPayOnArrival ? (
                    <CheckIcon className="size-4 stroke-[3]" />
                  ) : (
                    <CreditCard className="size-4" />
                  )
                }
                iconPosition="left"
                disabled={submitting || guestBookingDisabled || !pricing.currencyAvailable}
                className="shadow-lg shadow-primary/25"
                dir={dir}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default BookingWizard
