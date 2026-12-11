export const DEFAULT_MAX_TAG_LENGTH = 50

/**
 * Sanitizes raw tag text by:
 * - Trimming leading/trailing whitespace
 * - Stripping control characters and HTML tags
 * - Collapsing multiple spaces into a single space
 * - Applying Unicode NFC normalization
 */
export function sanitizeTag(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  return raw
    .trim()
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .normalize('NFC')
}

/**
 * Generates a clean, Unicode-aware URL slug from a tag string.
 * Supports multilingual characters including Arabic and Latin alphanumeric characters.
 */
export function tagToSlug(raw: string): string {
  const sanitized = sanitizeTag(raw)
  return sanitized
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
}
