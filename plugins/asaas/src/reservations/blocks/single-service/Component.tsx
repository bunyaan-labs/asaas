import React from 'react'
import { ServiceDetailClient } from '@/reservations/components/ServiceDetail.client'
import { getPayload } from 'payload'
import { getRequestLocale } from '@/core'

async function getResolvedPayload() {
  const configModule = await import('@payload-config')
  const config = configModule.default || configModule
  return getPayload({ config })
}

export interface SingleServiceBlockProps {
  id?: string
  blockType?: 'singleService'
  service?: string | number | any
  document?: any
  locale?: string
  reviewsEnabled?: boolean
  showReviews?: boolean
  allowResourceSelection?: boolean | null
  pageId?: string | number
  blockId?: string
  disableInnerContainer?: boolean
}

export const SingleServiceBlock: React.FC<SingleServiceBlockProps> = async (props) => {
  const {
    service: propService,
    document,
    locale: propLocale,
    reviewsEnabled = true,
    showReviews = true,
    allowResourceSelection = true,
  } = props

  const service = document || propService

  const locale = propLocale || (await getRequestLocale().catch(() => 'en'))

  // Ensure full service details (depth 3 for resources, thumbnail, gallery, pricing) are resolved
  let resolvedService: any =
    service &&
    typeof service === 'object' &&
    (service.name || service.slug) &&
    service.resources !== undefined
      ? service
      : null

  if (!resolvedService) {
    try {
      const payload = await getResolvedPayload()
      const explicitId =
        typeof service === 'string' || typeof service === 'number'
          ? String(service)
          : service && typeof service === 'object' && service.id
            ? String(service.id)
            : null

      if (explicitId) {
        resolvedService = await payload
          .findByID({
            collection: 'services' as any,
            id: explicitId,
            depth: 3,
            locale: locale as any,
            overrideAccess: true,
          })
          .catch(() => null)
      }

      if (!resolvedService) {
        const activeRes = await payload.find({
          collection: 'services' as any,
          where: { active: { equals: true } },
          limit: 1,
          depth: 3,
          locale: locale as any,
          overrideAccess: true,
        })
        resolvedService = activeRes.docs?.[0] || null
      }

      if (!resolvedService) {
        const anyRes = await payload.find({
          collection: 'services' as any,
          limit: 1,
          depth: 3,
          locale: locale as any,
          overrideAccess: true,
        })
        resolvedService = anyRes.docs?.[0] || null
      }
    } catch {
      resolvedService = service && typeof service === 'object' ? service : null
    }
  }

  if (!resolvedService) {
    return (
      <div className="container py-12 text-center text-muted-foreground border border-dashed rounded-xl my-4">
        No service found to display.
      </div>
    )
  }

  return (
    <div className="w-full">
      <ServiceDetailClient
        service={resolvedService}
        locale={locale}
        reviewsEnabled={showReviews !== false && reviewsEnabled !== false}
        allowResourceSelection={allowResourceSelection !== false}
      />
    </div>
  )
}

export default SingleServiceBlock
