'use client'

import React, { useEffect, useState } from 'react'
import {
  useSearchParams } from 'next/navigation'
import {
  BookingWizard,
  type ServiceOption,
  type ResourceOption,
  } from '@/reservations/components/BookingWizard.client'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useAppSettings } from '@/essentials/providers/AppSettings.provider'
import { EditableText,
  useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import { Loader as LoaderIcon,
  CalendarOff,
} from 'lucide-react'
import { AsaasButton } from '@/ui'
import { House } from 'lucide-react'

export interface BookingWizardPageBlockProps {
  id?: string
  pageId?: string
  title?: string | null
  subtitle?: string | null
  steps?: string[] | null
  allowServiceSelection?: boolean | null
  showStepIndicator?: boolean | null
  showSummaryPanel?: boolean | null
  /** Slug of the CMS page to redirect to after a free/pay-on-arrival booking */
  confirmationSlug?: string | null
  /** Slug of the CMS checkout page for paid bookings */
  checkoutSlug?: string | null
  stepLabels?: any
  disableInnerContainer?: boolean
}

export const BookingWizardPageBlock: React.FC<BookingWizardPageBlockProps> = (props) => {
  const {
    id: blockId = '',
    pageId = '',
    title,
    subtitle,
    stepLabels,
    confirmationSlug,
    checkoutSlug,
  } = props

  const searchParams = useSearchParams()
  const { locale, dir } = useLocale()
  const { settings } = useAppSettings()
  const { canEdit, editModeActive } = useFrontendEdit()

  const enableBookings = settings?.enableEcommerce !== false && settings?.enableBookings !== false

  const [allServices, setAllServices] = useState<ServiceOption[]>([])
  const [allResources, setAllResources] = useState<ResourceOption[]>([])
  const [loading, setLoading] = useState(true)

  const serviceId = searchParams?.get('serviceId') || ''
  const resourceId = searchParams?.get('resourceId') || ''

  useEffect(() => {
    if (!enableBookings) {
      setLoading(false)
      return
    }

    const localeQuery = locale ? `&locale=${encodeURIComponent(locale)}` : ''
    let cancelled = false
    Promise.all([
      fetch(`/api/services?limit=100&where[active][equals]=true&depth=2${localeQuery}`)
        .then((r) => r.json())
        .catch(() => ({ docs: [] })),
      fetch(`/api/resources?limit=100&where[active][equals]=true&depth=2${localeQuery}`)
        .then((r) => r.json())
        .catch(() => ({ docs: [] })),
    ]).then(([servicesData, resourcesData]) => {
      if (!cancelled) {
        setAllServices(servicesData?.docs || [])
        setAllResources(resourcesData?.docs || [])
        setLoading(false)
      }
    })

    return () => {
      cancelled = true
    }
  }, [enableBookings, locale])

  if (!enableBookings) {
    const isAr = locale === 'ar'
    return (
      <div
        className="min-h-[60vh] flex items-center justify-center bg-background px-4 py-16"
        dir={isAr ? 'rtl' : 'ltr'}
      >
        <div className="w-full max-w-md text-center flex flex-col items-center gap-6 rounded-3xl border border-border/60 bg-card/60 p-8 shadow-xl backdrop-blur-md">
          <div
            className="flex size-20 items-center justify-center rounded-2xl"
            style={{ backgroundColor: 'color-mix(in oklch, var(--destructive) 15%, transparent)' }}
          >
            <CalendarOff className="size-10 text-destructive" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-foreground tracking-tight">
              {isAr ? 'نظام الحجوزات غير متاح حالياً' : 'Online Bookings Currently Unavailable'}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
              {isAr
                ? 'نأسف، تم إيقاف استقبال الحجوزات والمواعيد عبر الإنترنت مؤقتاً.'
                : 'We apologize, online appointment booking is temporarily paused.'}
            </p>
          </div>
          <AsaasButton
            href="/"
            variant="primary"
            size="medium"
            label={isAr ? 'العودة للرئيسية' : 'Back to Home'}
            icon={<House className="size-4" />}
          />
        </div>
      </div>
    )
  }

  const initialService = serviceId
    ? allServices.find((s) => String(s.id) === String(serviceId)) || null
    : null

  const hasHeaderText = Boolean((canEdit && editModeActive) || title || subtitle)

  return (
    <div className="w-full pb-24" dir={dir}>
      {/* Header */}
      <div className="container mx-auto px-4 pt-10 sm:pt-14">
        {hasHeaderText && (
          <div className="text-center max-w-3xl mx-auto space-y-3 mb-8">
            {(canEdit && editModeActive) || title ? (
              <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                <EditableText value={title} pageId={pageId} blockId={blockId} field="title" locale={locale} />
              </h1>
            ) : null}

            {(canEdit && editModeActive) || subtitle ? (
              <p className="text-muted-foreground text-base sm:text-lg leading-relaxed">
                <EditableText
                  value={subtitle}
                  pageId={pageId}
                  blockId={blockId}
                  field="subtitle"
                  locale={locale}
                  multiline
                />
              </p>
            ) : null}
          </div>
        )}
      </div>

      {/* Booking Wizard Container */}
      <div className="container mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        {loading ? (
          <div className="w-full h-96 rounded-3xl border border-border/80 bg-card/80 backdrop-blur-xl flex flex-col items-center justify-center gap-4 text-muted-foreground text-sm shadow-xl">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary shadow-inner">
              <LoaderIcon className="size-7 animate-spin" />
            </div>
            <p className="font-bold text-foreground">
              {locale === 'ar' ? 'جاري تحميل نظام الحجز…' : 'Preparing interactive booking wizard…'}
            </p>
          </div>
        ) : (
          <BookingWizard
            allServices={allServices}
            allResources={allResources}
            initialService={initialService}
            initialResourceId={resourceId}
            locale={locale}
            stepLabels={stepLabels}
            pageId={pageId}
            blockId={blockId}
            confirmationSlug={
              confirmationSlug || (settings as any)?.orderConfirmationSlug || 'order-confirmation'
            }
            checkoutSlug={checkoutSlug || (settings as any)?.checkoutSlug || 'checkout'}
          />
        )}
      </div>
    </div>
  )
}

export default BookingWizardPageBlock
