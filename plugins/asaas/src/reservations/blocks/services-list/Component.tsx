'use client'

import React, { useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { ServicesCollectionClient } from '@/reservations/components/ServicesCollection.client'
import { MediaRenderer } from '@/ui'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import { getServicesListAction } from '@/reservations/actions/getServicesList.action'

export interface ServicesListBlockProps {
  id?: string
  pageId?: string
  title?: string | null
  subtitle?: string | null
  servicesPerPage?: number | null
  layout?: 'cards' | 'grid' | 'list' | null
  defaultSort?: 'popular' | 'newest' | 'price-asc' | null
  showSearch?: boolean | null
  showCategories?: boolean | null
  showDuration?: boolean | null
  showPrice?: boolean | null
  showBookingButton?: boolean | null
  showRatings?: boolean | null
  filterByCategory?: any[] | null
  bookingPageSlug?: string | null
  ctaBanner?: any
  disableInnerContainer?: boolean
}

export const ServicesListBlock: React.FC<ServicesListBlockProps> = (props) => {
  const {
    id: blockId = '',
    pageId = '',
    title,
    subtitle,
    servicesPerPage = 9,
    defaultSort = 'popular',
    ctaBanner,
  } = props

  const searchParams = useSearchParams()
  const { dir, locale } = useLocale()
  const { canEdit, editModeActive } = useFrontendEdit()

  const [data, setData] = useState<{
    docs: any[]
    totalDocs: number
    totalPages: number
    page: number
  }>({
    docs: [],
    totalDocs: 0,
    totalPages: 1,
    page: 1,
  })

  const q = searchParams?.get('q') || ''
  const page = Number(searchParams?.get('page') || '1')
  const category = searchParams?.get('category') || ''

  const resolvedSort =
    defaultSort === 'newest'
      ? '-createdAt'
      : defaultSort === 'price-asc'
        ? 'price-asc'
        : 'name'

  useEffect(() => {
    let isCurrent = true
    getServicesListAction({
      page,
      limit: servicesPerPage || 9,
      q,
      category,
      sort: resolvedSort,
    }).then((res) => {
      if (isCurrent && res) {
        setData({
          docs: res.docs || [],
          totalDocs: res.totalDocs || 0,
          totalPages: res.totalPages || 1,
          page: res.page || 1,
        })
      }
    })

    return () => {
      isCurrent = false
    }
  }, [page, q, category, servicesPerPage, resolvedSort])

  const hasCtaImage = Boolean(ctaBanner?.ctaImage?.imageGroup?.image || ctaBanner?.ctaImage?.image || ctaBanner?.ctaImage)

  return (
    <div className="w-full pb-8 sm:pb-12" dir={dir}>
      {/* Header */}
      {((canEdit && editModeActive) || title || subtitle) && (
        <div className="container mx-auto px-4 pt-6 sm:pt-8 mb-6">
          <div className="text-center max-w-3xl mx-auto space-y-3">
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
        </div>
      )}

      {/* Services Collection */}
      <ServicesCollectionClient
        initialDocs={data.docs}
        totalDocs={data.totalDocs}
        totalPages={data.totalPages}
        currentPage={data.page}
        initialQ={q}
        initialCategory={category}
        locale={locale}
      />

      {/* Optional CTA Banner */}
      {(ctaBanner?.enabled || (canEdit && editModeActive && pageId && blockId)) && (
        <div className="container mx-auto px-4 mt-16">
          <div className="relative overflow-hidden rounded-3xl bg-primary text-primary-foreground p-8 sm:p-12 text-center">
            {(hasCtaImage || (canEdit && editModeActive)) && (
              <div className="absolute inset-0 opacity-20">
                <MediaRenderer
                  src={hasCtaImage ? ctaBanner?.ctaImage : null}
                  className="w-full h-full object-cover"
                  editable={{
                    pageId,
                    blockId,
                    field: 'ctaBanner.ctaImage',
                    locale,
                  }}
                />
              </div>
            )}
            <div className="relative z-10 max-w-2xl mx-auto space-y-3">
              {((canEdit && editModeActive) || ctaBanner?.text) && (
                <h2 className="text-2xl sm:text-3xl font-bold">
                  <EditableText
                    value={ctaBanner?.text}
                    pageId={pageId}
                    blockId={blockId}
                    field="ctaBanner.text"
                    locale={locale}
                    placeholder="CTA Banner Headline"
                  />
                </h2>
              )}
              {((canEdit && editModeActive) || ctaBanner?.subtext) && (
                <p className="opacity-90 text-sm sm:text-base">
                  <EditableText
                    value={ctaBanner?.subtext}
                    pageId={pageId}
                    blockId={blockId}
                    field="ctaBanner.subtext"
                    locale={locale}
                    multiline
                    placeholder="CTA Banner Subtext"
                  />
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default ServicesListBlock
