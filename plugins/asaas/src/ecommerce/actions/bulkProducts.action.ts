'use server'

import { headers as getHeaders } from 'next/headers'
import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import { getRoleChecks } from '../../auth/roleChecks'
import {
  fetchProductsForBulkEditor,
  fetchProductCategories,
  fetchProductMediaList,
  uploadDirectProductMedia,
  executeBulkUpdateProducts,
  type BulkProductsQueryParams,
  type BulkProductsFetchResult,
  type BulkProductUpdatePayload,
  type BulkUpdateResult,
} from '../services/bulkProduct.service'

async function checkAdminOrEditorAuth() {
  const payload = await getResolvedPayload()
  const headersList = await getHeaders()
  const { user } = await payload.auth({ headers: headersList })

  if (
    !user ||
    (!getRoleChecks().isAdmin(user) && !getRoleChecks().isEditor(user))
  ) {
    throw new Error('Unauthorized. Admin or Editor permissions required.')
  }

  return { payload, user }
}

/**
 * Server Action: Fetch products with filters & pagination for bulk editor
 */
export async function getBulkProductsAction(
  params: BulkProductsQueryParams = {},
): Promise<{ success: boolean; data?: BulkProductsFetchResult; error?: string }> {
  try {
    const { payload } = await checkAdminOrEditorAuth()
    const result = await fetchProductsForBulkEditor(payload, params)
    return { success: true, data: result }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to fetch products' }
  }
}

/**
 * Server Action: Fetch available product categories for dropdown selectors
 */
export async function getBulkProductCategoriesAction(): Promise<{
  success: boolean
  categories?: Array<{ id: string; title: string; slug: string; parent: string | null }>
  error?: string
}> {
  try {
    const { payload } = await checkAdminOrEditorAuth()
    const categories = await fetchProductCategories(payload)
    return { success: true, categories }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to fetch categories' }
  }
}

/**
 * Server Action: Fetch media gallery from product-media
 */
export async function getBulkProductMediaAction(params: {
  page?: number
  limit?: number
  search?: string
}): Promise<{
  success: boolean
  media?: {
    docs: Array<{
      id: string
      filename?: string
      alt?: string
      url?: string
      thumbnailURL?: string
      mimeType?: string
      filesize?: number
    }>
    totalDocs: number
    totalPages: number
    page: number
  }
  error?: string
}> {
  try {
    const { payload } = await checkAdminOrEditorAuth()
    const media = await fetchProductMediaList(payload, params)
    return { success: true, media }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to fetch media' }
  }
}

/**
 * Server Action: Upload an image directly into product-media collection
 */
export async function uploadBulkProductMediaAction(formData: FormData): Promise<{
  success: boolean
  media?: {
    id: string
    filename?: string
    alt?: string
    url?: string
    thumbnailURL?: string
  }
  error?: string
}> {
  try {
    const { payload } = await checkAdminOrEditorAuth()
    const file = formData.get('file') as File | null
    const alt = (formData.get('alt') as string) || ''

    if (!file) {
      return { success: false, error: 'No file provided' }
    }

    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    const mediaDoc = await uploadDirectProductMedia(payload, {
      buffer,
      filename: file.name,
      mimeType: file.type || 'image/jpeg',
      alt: alt || file.name,
    })

    return { success: true, media: mediaDoc }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to upload media' }
  }
}

/**
 * Server Action: Execute batch update on products
 */
export async function executeBulkUpdateProductsAction(
  updates: BulkProductUpdatePayload[],
): Promise<{ success: boolean; result?: BulkUpdateResult; error?: string }> {
  try {
    const { payload } = await checkAdminOrEditorAuth()

    if (!Array.isArray(updates) || updates.length === 0) {
      return { success: false, error: 'No updates provided' }
    }

    const result = await executeBulkUpdateProducts(payload, updates)
    return { success: true, result }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to execute bulk update' }
  }
}
