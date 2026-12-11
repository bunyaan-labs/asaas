export type MediaType =
  | 'image'
  | 'video'
  | 'audio'
  | 'pdf'
  | 'office'
  | 'text'
  | 'archive'
  | 'other'

export interface MediaItemDoc {
  id?: string | number
  filename?: string
  url?: string
  thumbnailURL?: string
  mimeType?: string
  filesize?: number
  width?: number
  height?: number
  alt?: string
  caption?: any
  staticDir?: string
  sizes?: Record<
    string,
    {
      url?: string
      filename?: string
      width?: number
      height?: number
      mimeType?: string
    }
  >
  [key: string]: any
}

const VIDEO_EXT_REGEX = /\.(mp4|webm|ogg|mov|mkv|m4v|avi|wmv|flv|3gp|m4p)$/i
const AUDIO_EXT_REGEX = /\.(mp3|wav|ogg|aac|m4a|flac|wma|opus|aiff)$/i
const IMAGE_EXT_REGEX = /\.(jpg|jpeg|png|webp|gif|svg|avif|bmp|ico|tiff|heic|heif)$/i
const PDF_EXT_REGEX = /\.pdf$/i
const OFFICE_EXT_REGEX = /\.(doc|docx|xls|xlsx|ppt|pptx|odt|ods|odp|rtf|csv)$/i
const TEXT_EXT_REGEX = /\.(txt|md|json|xml|html|css|js|ts|tsx|jsx|yaml|yml|log)$/i
const ARCHIVE_EXT_REGEX = /\.(zip|rar|7z|tar|gz|bz2|xz)$/i

/**
 * Categorize a file by its MIME type and filename extension.
 */
export function getMediaType(mimeType = '', filename = ''): MediaType {
  const mime = (mimeType || '').toLowerCase()
  const name = (filename || '').toLowerCase()

  if (mime.startsWith('video/') || VIDEO_EXT_REGEX.test(name)) {
    return 'video'
  }
  if (mime.startsWith('audio/') || AUDIO_EXT_REGEX.test(name)) {
    return 'audio'
  }
  if (mime.startsWith('image/') || IMAGE_EXT_REGEX.test(name)) {
    return 'image'
  }
  if (mime.includes('pdf') || PDF_EXT_REGEX.test(name)) {
    return 'pdf'
  }
  if (
    mime.includes('word') ||
    mime.includes('officedocument') ||
    mime.includes('excel') ||
    mime.includes('powerpoint') ||
    mime.includes('ms-excel') ||
    mime.includes('msword') ||
    OFFICE_EXT_REGEX.test(name)
  ) {
    return 'office'
  }
  if (
    mime.startsWith('text/') ||
    mime.includes('json') ||
    mime.includes('xml') ||
    mime.includes('javascript') ||
    TEXT_EXT_REGEX.test(name)
  ) {
    return 'text'
  }
  if (
    mime.includes('zip') ||
    mime.includes('compressed') ||
    mime.includes('tar') ||
    ARCHIVE_EXT_REGEX.test(name)
  ) {
    return 'archive'
  }

  return 'other'
}

/**
 * Resolve the public URL of a media document with fallbacks for previewing.
 */
export function resolvePreviewMediaUrl(doc?: MediaItemDoc | null): string {
  if (!doc) return ''

  // 1. Direct url field
  if (doc.url && typeof doc.url === 'string') {
    if (
      doc.url.startsWith('http://') ||
      doc.url.startsWith('https://') ||
      doc.url.startsWith('/') ||
      doc.url.startsWith('blob:') ||
      doc.url.startsWith('data:')
    ) {
      return doc.url
    }
    return `/${doc.url}`
  }

  // 2. thumbnailURL field
  if (doc.thumbnailURL && typeof doc.thumbnailURL === 'string') {
    if (
      doc.thumbnailURL.startsWith('http://') ||
      doc.thumbnailURL.startsWith('https://') ||
      doc.thumbnailURL.startsWith('/') ||
      doc.thumbnailURL.startsWith('blob:') ||
      doc.thumbnailURL.startsWith('data:')
    ) {
      return doc.thumbnailURL
    }
    return `/${doc.thumbnailURL}`
  }

  // 3. Fallback to /media/<filename>
  if (doc.filename && typeof doc.filename === 'string') {
    const filename = doc.filename.trim()
    if (filename.startsWith('/')) {
      return filename
    }
    return `/media/${filename}`
  }

  return ''
}

export { resolvePreviewMediaUrl as resolveMediaUrl }

/**
 * Format bytes into human-readable size string.
 */
export function formatFileSize(bytes?: number | null): string {
  if (bytes === undefined || bytes === null || isNaN(bytes) || bytes < 0) {
    return ''
  }
  if (bytes === 0) return '0 B'

  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(1024))
  const unitIndex = Math.min(i, units.length - 1)
  const size = bytes / Math.pow(1024, unitIndex)

  return `${size.toFixed(unitIndex === 0 ? 0 : 2)} ${units[unitIndex]}`
}

/**
 * Check if the document or system is currently in Arabic.
 */
export function isArabicLocale(): boolean {
  if (typeof document === 'undefined') return false

  const doc = document
  const win = typeof window !== 'undefined' ? window : null

  const lang =
    win?.localStorage?.getItem('language') ||
    win?.localStorage?.getItem('payload-language') ||
    decodeURIComponent(doc.cookie?.match(/(?:^|;\s*)(?:language|payload-language)=([^;]+)/)?.[1] || '') ||
    doc.documentElement?.lang ||
    (typeof navigator !== 'undefined' ? navigator.language : null)

  const normalized = (lang || '').toLowerCase()
  return (
    normalized === 'ar' ||
    normalized.startsWith('ar-') ||
    Boolean(doc.documentElement?.lang?.toLowerCase().startsWith('ar')) ||
    doc.documentElement?.dir === 'rtl'
  )
}

export type OfficeSubtype = 'excel' | 'powerpoint' | 'word' | 'other'

/**
 * Determine the specific office application format.
 */
export function getOfficeSubtype(filename = '', mimeType = ''): OfficeSubtype {
  const name = (filename || '').toLowerCase()
  const mime = (mimeType || '').toLowerCase()

  if (
    /\.(xlsx|xls|csv|tsv|ods)$/i.test(name) ||
    mime.includes('spreadsheet') ||
    mime.includes('excel') ||
    mime.includes('csv')
  ) {
    return 'excel'
  }
  if (
    /\.(pptx|ppt|odp)$/i.test(name) ||
    mime.includes('presentation') ||
    mime.includes('powerpoint')
  ) {
    return 'powerpoint'
  }
  if (
    /\.(docx|doc|odt|rtf)$/i.test(name) ||
    mime.includes('wordprocessing') ||
    mime.includes('word') ||
    mime.includes('msword')
  ) {
    return 'word'
  }
  return 'other'
}
