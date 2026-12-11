import type { ImportPlatform, ImportFileFormat, NormalizedProductImport } from '../types'
import { parsePayloadImport } from '@/ecommerce/services/import/parsers/payloadParser'
import { parseWooCommerceImport } from '@/ecommerce/services/import/parsers/woocommerceParser'
import { parseShopifyImport } from '@/ecommerce/services/import/parsers/shopifyParser'
import { parseWixImport } from '@/ecommerce/services/import/parsers/wixParser'
import { parseMagentoImport } from '@/ecommerce/services/import/parsers/magentoParser'
import { parseOpenCartImport } from '@/ecommerce/services/import/parsers/opencartParser'

export function parseProducts(
  content: string,
  platform: ImportPlatform,
  format: ImportFileFormat,
): NormalizedProductImport[] {
  if (!content || !content.trim()) {
    throw new Error('Import file is empty')
  }

  switch (platform) {
    case 'payload':
      if (format !== 'json' && format !== 'csv') {
        throw new Error('Payload CMS supports JSON and CSV imports')
      }
      return parsePayloadImport(content, format)

    case 'woocommerce':
      if (format !== 'csv' && format !== 'xml') {
        throw new Error('WooCommerce supports CSV and XML imports')
      }
      return parseWooCommerceImport(content, format)

    case 'shopify':
      if (format !== 'csv' && format !== 'json') {
        throw new Error('Shopify supports CSV and JSON imports')
      }
      return parseShopifyImport(content, format)

    case 'wix':
      if (format !== 'csv' && format !== 'json') {
        throw new Error('Wix supports CSV and JSON imports')
      }
      return parseWixImport(content, format)

    case 'magento':
      if (format !== 'csv' && format !== 'xml') {
        throw new Error('Magento supports CSV and XML imports')
      }
      return parseMagentoImport(content, format)

    case 'opencart':
      return parseOpenCartImport(content, format)

    default:
      throw new Error(`Unsupported platform: ${platform}`)
  }
}
