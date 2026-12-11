'use server'

import type { PaginatedResult } from './types'

export interface FetchPaginatedParams {
  collection: string
  page: number
  limit: number
  where?: Record<string, unknown>
  sort?: string
  depth?: number
  select?: Record<string, boolean>
  overrideAccess?: boolean
  locale?: string
}

/**
 * Fetch a paginated slice from any Payload collection.
 */
export async function fetchPaginated<T = Record<string, unknown>>(
  params: FetchPaginatedParams,
): Promise<PaginatedResult<T>> {
  const {
    collection,
    page = 1,
    limit = 10,
    where,
    sort = '-createdAt',
    depth = 1,
    locale,
  } = params

  try {
    const serverUrl =
      process.env.NEXT_PUBLIC_SERVER_URL ||
      process.env.PAYLOAD_PUBLIC_SERVER_URL ||
      'http://localhost:3000'
    const url = new URL(`/api/${collection}`, serverUrl)
    url.searchParams.set('page', String(page))
    url.searchParams.set('limit', String(limit))
    url.searchParams.set('depth', String(depth))
    if (sort) url.searchParams.set('sort', sort)
    if (locale) url.searchParams.set('locale', locale)
    if (where && Object.keys(where).length > 0) {
      url.searchParams.set('where', JSON.stringify(where))
    }

    const res = await fetch(url.toString(), {
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
      },
    })

    if (res.ok) {
      const data = await res.json()
      return {
        docs: data.docs || [],
        totalDocs: data.totalDocs || 0,
        totalPages: data.totalPages || 1,
        page: data.page || page,
        limit: data.limit || limit,
        hasNextPage: Boolean(data.hasNextPage),
        hasPrevPage: Boolean(data.hasPrevPage),
        nextPage: data.nextPage ?? null,
        prevPage: data.prevPage ?? null,
        pagingCounter: data.pagingCounter ?? 0,
      }
    }
  } catch {
    // Graceful fallback
  }

  return {
    docs: [],
    totalDocs: 0,
    totalPages: 1,
    page: 1,
    limit,
    hasNextPage: false,
    hasPrevPage: false,
    nextPage: null,
    prevPage: null,
    pagingCounter: 0,
  }
}
