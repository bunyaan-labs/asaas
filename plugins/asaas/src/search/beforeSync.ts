import { BeforeSync } from '@payloadcms/plugin-search/types'
import { asaasBeforeSyncWithSearch } from './asaas-beforeSync'
import { extractKeywords } from 'payload-plugin-related-items'
import { extractTagsText } from './utils/prioritizeSearchResults'

const ignoredValues = new Set([
  'left',
  'right',
  'center',
  'top',
  'bottom',
  'start',
  'end',
  'default',
  'primary',
  'secondary',
  'imageRight',
  'imageLeft',
  'mediaText',
  'imageText',
  'image with text',
  'cover',
  'contain',
  'fill',
  '4.9/5',
])

export function extractAllText(value: any): string {
  if (!value) return ''
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (ignoredValues.has(trimmed.toLowerCase())) return ''
    return trimmed
  }
  if (typeof value === 'number') {
    // Ignore pure numbers (like filesize, width, height, coordinates)
    return ''
  }
  if (Array.isArray(value)) {
    return value.map(extractAllText).filter(Boolean).join(' ')
  }
  if (typeof value === 'object') {
    // If it's a media / upload record, only extract alt or caption text (never metadata)
    if (value.mimeType || (value.filename && (value.filesize || value.width))) {
      return [value.alt, value.caption].filter((v) => typeof v === 'string' && v.trim()).join(' ')
    }

    if (value.text && typeof value.text === 'string') {
      return value.text
    }
    if (value.children && Array.isArray(value.children)) {
      return value.children.map(extractAllText).filter(Boolean).join(' ')
    }
    if (value.root) {
      return extractAllText(value.root)
    }

    const ignoredKeys = new Set([
      'id',
      '_id',
      'blockType',
      'blockName',
      '_status',
      'createdAt',
      'updatedAt',
      'relationTo',
      'format',
      'version',
      'mode',
      'direction',
      'type',
      'style',
      // Technical media & upload metadata
      'mimeType',
      'filename',
      'filesize',
      'width',
      'height',
      'focalX',
      'focalY',
      'sizes',
      'thumbnailURL',
      'url',
      'prefix',
      'blurhash',
      'collection',
      'imageGroup',
      // Layout, theme & styling attributes that shouldn't pollute search index
      'variant',
      'color',
      'theme',
      'bgColor',
      'backgroundColor',
      'align',
      'alignment',
      'position',
      'fit',
      'fitField',
      'size',
      'shape',
      'shadow',
      'padding',
      'margin',
      'aspectRatio',
      'rounded',
      'radius',
      'columns',
      'order',
      'state',
      'status',
      'target',
      'imagePosition',
      'mockupPosition',
      'showTrustProof',
      'alternateBgColor',
      'ratingScore',
      'trustText',
      'floatingStatValue',
      'floatingStatLabel',
    ])

    return Object.entries(value)
      .filter(([k]) => !ignoredKeys.has(k))
      .map(([, v]) => extractAllText(v))
      .filter(Boolean)
      .join(' ')
  }
  return ''
}

export const beforeSyncWithSearch: BeforeSync = async (args) => {
  const doc = await asaasBeforeSyncWithSearch(args)
  const originalDoc = args.originalDoc || {}

  const layoutEnText = extractAllText(originalDoc.layout)
  const layoutArText = extractAllText(originalDoc.layoutAr)
  const contentText = extractAllText(originalDoc.content)
  const categoryTitles = Array.isArray(originalDoc.categories)
    ? originalDoc.categories
        .map((cat: any) => (typeof cat === 'object' ? cat.title : ''))
        .filter(Boolean)
        .join(' ')
    : ''

  const rawTitle = originalDoc.title || originalDoc.name
  const titleEn =
    typeof rawTitle === 'string'
      ? !/[\u0600-\u06FF]/.test(rawTitle)
        ? rawTitle
        : ''
      : rawTitle?.en || ''
  const titleAr =
    typeof rawTitle === 'string'
      ? /[\u0600-\u06FF]/.test(rawTitle)
        ? rawTitle
        : ''
      : rawTitle?.ar || ''
  const descEn = extractAllText(
    originalDoc.meta?.description || originalDoc.shortDescription || originalDoc.description,
  )
  const descAr = extractAllText(
    originalDoc.metaAr?.description || originalDoc.shortDescriptionAr || originalDoc.descriptionAr,
  )

  const tagsText = extractTagsText(originalDoc.tags)

  const englishText = [titleEn, originalDoc.name, descEn, contentText, layoutEnText, categoryTitles, tagsText]
    .filter(Boolean)
    .join(' ')
  const arabicText = [titleAr, descAr, layoutArText].filter(Boolean).join(' ')

  const fullText = [englishText, arabicText].filter(Boolean).join(' ')

  return {
    ...doc,
    titleEn,
    titleAr,
    tags: tagsText,
    content: fullText,
    contentEn: englishText,
    contentAr: arabicText,
    keywords: extractKeywords(fullText),
  }
}
