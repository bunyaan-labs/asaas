'use server'

import { headers as getHeaders } from 'next/headers'
import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import { getRoleChecks } from '../../auth/roleChecks'
import type {
  ImportPlatform,
  ImportFileFormat,
  ImportOptions,
  ImportProgressResult,
  NormalizedProductImport,
} from '../services/import/types'
import { parseProducts } from '../services/import/parsers'
import { importProductsToPayload } from '../services/import/productImport.service'

export interface ParseProductsResult {
  success: boolean
  error?: string
  total?: number
  preview?: NormalizedProductImport[]
}

export interface ExecuteImportResult {
  success: boolean
  error?: string
  result?: ImportProgressResult
}

/**
 * Server action to preview and validate uploaded product file
 */
export async function previewProductImportAction({
  fileContent,
  platform,
  fileFormat,
}: {
  fileContent: string
  platform: ImportPlatform
  fileFormat: ImportFileFormat
}): Promise<ParseProductsResult> {
  try {
    const payload = await getResolvedPayload()
    const headersList = await getHeaders()
    const { user } = await payload.auth({ headers: headersList })

    if (!user || !getRoleChecks().isAdmin(user as any)) {
      return { success: false, error: 'Unauthorized. Admin permissions required.' }
    }

    const parsed = parseProducts(fileContent, platform, fileFormat)

    return {
      success: true,
      total: parsed.length,
      preview: parsed.slice(0, 10),
    }
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Failed to parse file',
    }
  }
}

/**
 * Server action to execute product batch import
 */
export async function executeProductImportAction({
  products,
  options,
}: {
  products: NormalizedProductImport[]
  options: ImportOptions
}): Promise<ExecuteImportResult> {
  try {
    const payload = await getResolvedPayload()
    const headersList = await getHeaders()
    const { user } = await payload.auth({ headers: headersList })

    if (!user || !getRoleChecks().isAdmin(user as any)) {
      return { success: false, error: 'Unauthorized. Admin permissions required.' }
    }

    if (!Array.isArray(products) || products.length === 0) {
      return { success: false, error: 'No products provided for import' }
    }

    const result = await importProductsToPayload(products, options, payload)

    return {
      success: true,
      result,
    }
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Failed to execute product import',
    }
  }
}
