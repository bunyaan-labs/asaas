'use server'

import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import { getActiveCurrencyFromPayload } from '../../core/utils/getActiveCurrency'
import { getRequestLocale } from '@/core'

export interface GetServicesListParams {
  page?: number
  limit?: number
  q?: string
  category?: string
  sort?: string
}

const VALID_BUSINESS_TYPES = new Set([
  'clinic',
  'salon',
  'hotel',
  'restaurant',
  'event',
  'consultation',
  'general',
])

export async function getServicesListAction(params: GetServicesListParams = {}) {
  const { page = 1, limit = 9, q = '', category = '', sort = 'name' } = params
  const locale = await getRequestLocale()
  const payload = await getResolvedPayload()

  let resolvedSort = sort || 'name'
  if (resolvedSort === 'price' || resolvedSort === 'price-asc' || resolvedSort === '-price') {
    const activeCur = (await getActiveCurrencyFromPayload(payload).catch(() => 'USD')) || 'USD'
    resolvedSort = resolvedSort.startsWith('-')
      ? `-priceIn${activeCur}`
      : `priceIn${activeCur}`
  }

  const servicesFields = (payload as any)?.collections?.services?.config?.fields
  const hasCategoriesField =
    Array.isArray(servicesFields) &&
    servicesFields.some((f: any) => f?.name === 'categories')

  const categoryFilter: any[] = []
  if (category) {
    if (hasCategoriesField) {
      categoryFilter.push({ categories: { contains: category } })
    } else if (VALID_BUSINESS_TYPES.has(category)) {
      categoryFilter.push({ businessType: { equals: category } })
    }
  }

  const servicesResult = await payload.find({
    collection: 'services' as any,
    page,
    limit,
    locale: locale as any,
    depth: 2,
    where: {
      and: [
        { active: { equals: true } },
        ...categoryFilter,
        ...(q
          ? [
              {
                or: [{ name: { like: q } }, { shortDescription: { like: q } }],
              },
            ]
          : []),
      ],
    },
    sort: resolvedSort,
  })

  return {
    docs: servicesResult.docs as any[],
    totalDocs: servicesResult.totalDocs,
    totalPages: servicesResult.totalPages,
    page: servicesResult.page ?? 1,
    locale,
  }
}
