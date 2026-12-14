'use client'

import React, { useEffect, useState } from 'react'
import {
  BookingWizard as BookingWizardIcon,
  type ServiceOption,
  type ResourceOption,
  } from '@/reservations/components/BookingWizard.client'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useAppSettings } from '@/essentials/providers/AppSettings.provider'
import { CalendarCheck as CalendarCheckIcon,
  Loader as LoaderIcon,
} from 'lucide-react'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'

interface BookingWizardBlockComponentProps {
  heading?: string | null
  subheading?: string | null
  defaultService?: any
  lockService?: boolean
  allowResourceSelection?: boolean
  signInCallbackUrl?: string | null
  alternateBgColor?: boolean | null
  pageId?: string | number
  blockId?: string
  id?: string
  locale?: string
}

export const BookingWizardBlockComponent: React.FC<BookingWizardBlockComponentProps> = ({
  heading,
  subheading,
  defaultService,
  lockService = false,
  allowResourceSelection = true,
  signInCallbackUrl,
  alternateBgColor,
  pageId,
  blockId: rawBlockId,
  id,
  locale: propLocale,
}) => {
  const { locale: ctxLocale, dir } = useLocale()
  const locale = propLocale || ctxLocale
  const blockId = rawBlockId || id
  const { canEdit, isEditModeActive } = useFrontendEdit()
  const editModeActive = canEdit && isEditModeActive
  const { settings } = useAppSettings()
  const enableBookings = settings?.enableEcommerce !== false && settings?.enableBookings !== false

  const initialServiceObj =
    defaultService && typeof defaultService === 'object' ? (defaultService as ServiceOption) : null
  const initialServiceId = initialServiceObj?.id ?? null
  const [allServices, setAllServices] = useState<ServiceOption[]>(
    initialServiceObj ? [initialServiceObj] : [],
  )
  const [allResources, setAllResources] = useState<ResourceOption[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!enableBookings) return
    let cancelled = false
    const localeQuery = locale ? `&locale=${encodeURIComponent(locale)}` : ''
    const hasLockedObject = Boolean(lockService && initialServiceObj)
    const servicesPromise = hasLockedObject
      ? Promise.resolve({ docs: [initialServiceObj] })
      : fetch(`/api/services?limit=100&where[active][equals]=true&depth=2${localeQuery}`)
          .then((r) => r.json())
          .catch(() => ({ docs: [] }))
    const resourcesPromise =
      !allowResourceSelection && hasLockedObject
        ? Promise.resolve({ docs: [] })
        : fetch(`/api/resources?limit=100&where[active][equals]=true&depth=2${localeQuery}`)
            .then((r) => r.json())
            .catch(() => ({ docs: [] }))

    Promise.all([servicesPromise, resourcesPromise]).then(([servicesData, resourcesData]) => {
      if (!cancelled) {
        setAllServices(servicesData?.docs || (initialServiceObj ? [initialServiceObj] : []))
        setAllResources(resourcesData?.docs || [])
        setLoading(false)
      }
    })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by primitive initialServiceId to avoid redundant refetches on parent re-render
  }, [enableBookings, locale, lockService, allowResourceSelection, initialServiceId])

  if (!enableBookings) {
    return null
  }

  const resolvedDefaultService =
    initialServiceObj ??
    (defaultService != null
      ? allServices.find((s) => String(s.id) === String(defaultService)) || null
      : null)

  return (
    <section
      className={`relative pt-12 pb-6 sm:pt-16 sm:pb-8 md:pt-16 md:pb-8 lg:pt-20 lg:pb-10 transition-colors duration-300 overflow-hidden ${
        alternateBgColor ? 'bg-surface' : 'bg-background'
      }`}
      dir={dir}
    >
      {/* ── Background Ambient Glow ────────────────────────────────────────── */}
      <div
        className="absolute top-10 start-1/2 -translate-x-1/2 w-full max-w-4xl h-80 rounded-full blur-3xl opacity-15 pointer-events-none -z-0"
        style={{ background: 'radial-gradient(circle, var(--primary) 0%, transparent 70%)' }}
      />

      <div className="container mx-auto max-w-5xl px-4 sm:px-6 relative z-10">
        {(canEdit && editModeActive) || heading || subheading ? (
          <div className="text-center mb-10 flex flex-col items-center gap-3">
            <div className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-extrabold bg-primary/10 text-primary border border-primary/20 shadow-sm backdrop-blur-md">
              <CalendarCheckIcon className="size-4 text-primary" />
              <span>
                {locale === 'ar' ? 'نظام الحجز والمواعيد الذكي' : 'Smart Online Scheduling'}
              </span>
            </div>

            {(canEdit && editModeActive) || heading ? (
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-heading font-extrabold tracking-tight text-foreground">
                {pageId && blockId ? (
                  <EditableText
                    value={heading ?? ''}
                    pageId={pageId}
                    blockId={blockId}
                    field="heading"
                    locale={locale}
                    placeholder="Book Your Appointment"
                    as="span"
                  />
                ) : (
                  heading
                )}
              </h2>
            ) : null}
            {(canEdit && editModeActive) || subheading ? (
              <p className="max-w-2xl text-sm sm:text-base text-muted-foreground leading-relaxed theme-body-text opacity-85">
                {pageId && blockId ? (
                  <EditableText
                    value={subheading ?? ''}
                    pageId={pageId}
                    blockId={blockId}
                    field="subheading"
                    locale={locale}
                    placeholder="Choose your preferred service, specialist, and time slot..."
                    as="span"
                    multiline
                  />
                ) : (
                  subheading
                )}
              </p>
            ) : null}
          </div>
        ) : null}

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
          <BookingWizardIcon
            initialService={resolvedDefaultService}
            lockService={Boolean(lockService && resolvedDefaultService)}
            allowResourceSelection={allowResourceSelection}
            allServices={allServices}
            allResources={allResources}
            locale={locale}
            confirmationSlug={(settings as any)?.orderConfirmationSlug || 'order-confirmation'}
            checkoutSlug={(settings as any)?.checkoutSlug || 'checkout'}
            signInCallbackUrl={signInCallbackUrl}
          />
        )}
      </div>
    </section>
  )
}

export default BookingWizardBlockComponent
