export type ImportPlatform =
  | 'payload'
  | 'woocommerce'
  | 'shopify'
  | 'wix'
  | 'magento'
  | 'opencart'

export type ImportFileFormat = 'json' | 'csv' | 'xml'

export interface PlatformConfig {
  id: ImportPlatform
  name: string
  description: string
  supportedFormats: ImportFileFormat[]
  badge: string
  iconName: string
}

export interface NormalizedProductImport {
  title: string
  slug?: string
  sku?: string
  description?: string
  shortDescription?: string
  price: number // Base currency amount e.g. 99.99
  compareAtPrice?: number | null // Base currency amount e.g. 129.99
  currency?: string // e.g. 'USD'
  inventory?: number
  categories?: string[] // category names e.g. ['Clothing', 'Shirts']
  thumbnailUrl?: string // URL of primary product image
  galleryUrls?: string[] // Array of additional gallery image URLs
  status?: 'published' | 'draft'
  rawSource?: Record<string, any>
}

export interface ImportOptions {
  platform: ImportPlatform
  publishStatus: 'published' | 'draft'
  autoCreateCategories: boolean
  downloadImages: boolean
  defaultCurrency?: string
  currencyMultiplier?: number
}

export interface ImportProgressResult {
  total: number
  created: number
  updated: number
  skipped: number
  importedImages: number
  errors: string[]
  sampleImportedTitles: string[]
}
