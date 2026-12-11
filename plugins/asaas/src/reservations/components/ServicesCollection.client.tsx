'use client'

import React from 'react'
import {
  useSearchParams } from 'next/navigation'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { SearchBar } from '@/ui'
import { ServiceCard,
  type ServiceCardData } from '@/reservations/components/ServiceCard'
import {
  Pagination,
  PaginationContent as PaginationContentIcon,
  PaginationItem as PaginationItemIcon,
  PaginationLink as PaginationLinkIcon,
  PaginationNext as PaginationNextIcon,
  PaginationPrevious as PaginationPreviousIcon,
  } from '@/ui/ui/pagination'
import { CalendarCheck as CalendarCheckIcon,
} from 'lucide-react'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface ServicesCollectionClientProps {
  initialDocs: ServiceCardData[]
  totalDocs: number
  totalPages: number
  currentPage: number
  initialQ: string
  initialCategory: string
  locale: string
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export const ServicesCollectionClient: React.FC<ServicesCollectionClientProps> = ({
  initialDocs,
  totalDocs,
  totalPages,
  currentPage,
  initialQ,
  initialCategory,
  locale,
}) => {
  const { t, dir } = useLocale()
  const searchParams = useSearchParams()

  const isRtl = dir === 'rtl'

  const buildPageUrl = (page: number) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set('page', String(page))
    return `?${params.toString()}`
  }

  return (
    <div className="w-full bg-background" dir={dir}>
      {/* ── Page Header ───────────────────────────────────────────── */}
      <div className="border-b border-border bg-card/60 backdrop-blur-sm">
        <div className="container mx-auto max-w-7xl px-4 py-5 sm:py-6 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2.5 mb-1.5">
                <div
                  className="flex size-9 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: 'color-mix(in oklch, var(--primary) 15%, transparent)',
                  }}
                >
                  <CalendarCheckIcon className="size-5" style={{ color: 'var(--primary)' }} />
                </div>
                <h1 className="text-2xl font-extrabold text-foreground tracking-tight">
                  {t('booking.servicesTitle') ?? 'Our Services'}
                </h1>
              </div>
              <p className="text-sm text-muted-foreground">
                {totalDocs > 0
                  ? `${totalDocs} ${t('booking.servicesAvailable') ?? 'services available'}`
                  : (t('booking.noServices') ?? 'No services found')}
              </p>
            </div>

            {/* Search */}
            <div className="w-full sm:max-w-xs">
              <SearchBar
                placeholder={t('booking.searchServices') ?? 'Search services…'}
                paramKey="q"
              />
            </div>
          </div>
        </div>
      </div>

      {/* ── Grid ──────────────────────────────────────────────────── */}
      <div className="container mx-auto max-w-7xl px-4 py-6 sm:py-8 sm:px-6 lg:px-8">
        {initialDocs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center gap-4">
            <div className="flex size-16 items-center justify-center rounded-2xl bg-muted/50 text-muted-foreground">
              <CalendarCheckIcon className="size-8 opacity-40" />
            </div>
            <div>
              <p className="font-semibold text-foreground">
                {t('booking.noServicesFound') ?? 'No services found'}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {t('booking.tryAdjustingSearch') ?? 'Try adjusting your search or filters.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {initialDocs.map((service) => (
              <ServiceCard key={service.slug || String(service.id)} service={service} />
            ))}
          </div>
        )}

        {/* ── Pagination ──────────────────────────────────────────── */}
        {totalPages > 1 && (
          <div className="mt-8 sm:mt-10 flex justify-center">
            <Pagination>
              <PaginationContentIcon>
                {currentPage > 1 && (
                  <PaginationItemIcon>
                    <PaginationPreviousIcon href={buildPageUrl(currentPage - 1)} />
                  </PaginationItemIcon>
                )}

                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                  <PaginationItemIcon key={p}>
                    <PaginationLinkIcon href={buildPageUrl(p)} isActive={p === currentPage}>
                      {p}
                    </PaginationLinkIcon>
                  </PaginationItemIcon>
                ))}

                {currentPage < totalPages && (
                  <PaginationItemIcon>
                    <PaginationNextIcon href={buildPageUrl(currentPage + 1)} />
                  </PaginationItemIcon>
                )}
              </PaginationContentIcon>
            </Pagination>
          </div>
        )}
      </div>
    </div>
  )
}

export default ServicesCollectionClient
