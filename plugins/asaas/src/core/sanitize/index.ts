/**
 * @bunyaan/asaas — Input Sanitization Utilities
 *
 * Provides utilities for sanitizing user input to prevent XSS,
 * injection attacks, and other security vulnerabilities.
 *
 * @example
 * ```ts
 * import { sanitizeHtml, sanitizeString, sanitizeObject } from '@bunyaan/asaas'
 *
 * // Sanitize HTML content
 * const safeHtml = sanitizeHtml(userInput)
 *
 * // Sanitize plain text (removes all HTML)
 * const safeText = sanitizeString(userInput)
 *
 * // Recursively sanitize an object
 * const safeData = sanitizeObject(formData)
 * ```
 */

// ============================================================================
// HTML Entity Encoding
// ============================================================================

/**
 * HTML entities for escaping dangerous characters.
 */
const HTML_ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#x27;',
  '/': '&#x2F;',
  '`': '&#x60;',
  '=': '&#x3D;',
}

/**
 * Reverse mapping for decoding HTML entities.
 */
const HTML_ENTITY_DECODE: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#x27;': "'",
  '&#39;': "'",
  '&#x2F;': '/',
  '&#x60;': '`',
  '&#x3D;': '=',
  '&nbsp;': ' ',
}

/**
 * Escape HTML special characters to prevent XSS.
 *
 * @param str - The string to escape
 * @returns The escaped string safe for HTML output
 *
 * @example
 * ```ts
 * escapeHtml('<script>alert("xss")</script>')
 * // Returns: '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'
 * ```
 */
export function escapeHtml(str: string): string {
  if (typeof str !== 'string') return ''
  return str.replace(/[&<>"'`=/]/g, (char) => HTML_ENTITIES[char] || char)
}

/**
 * Unescape HTML entities back to their original characters.
 *
 * @param str - The string with HTML entities
 * @returns The unescaped string
 */
export function unescapeHtml(str: string): string {
  if (typeof str !== 'string') return ''
  return str.replace(
    /&(?:amp|lt|gt|quot|#x27|#39|#x2F|#x60|#x3D|nbsp);/gi,
    (entity) => HTML_ENTITY_DECODE[entity.toLowerCase()] || entity,
  )
}

// ============================================================================
// HTML Sanitization
// ============================================================================

/**
 * Options for HTML sanitization.
 */
export interface SanitizeHtmlOptions {
  /** Allowed HTML tags (default: common safe tags) */
  allowedTags?: string[]
  /** Allowed attributes per tag (default: safe attributes) */
  allowedAttributes?: Record<string, string[]>
  /** Allow data-* attributes (default: false) */
  allowDataAttributes?: boolean
  /** Strip all tags and return text only (default: false) */
  stripAllTags?: boolean
  /** Maximum length of output (default: unlimited) */
  maxLength?: number
}

/**
 * Default allowed HTML tags for rich text.
 */
const DEFAULT_ALLOWED_TAGS = [
  'p',
  'br',
  'b',
  'i',
  'u',
  's',
  'em',
  'strong',
  'small',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'ul',
  'ol',
  'li',
  'a',
  'img',
  'blockquote',
  'code',
  'pre',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'div',
  'span',
]

/**
 * Default allowed attributes per tag.
 */
const DEFAULT_ALLOWED_ATTRIBUTES: Record<string, string[]> = {
  a: ['href', 'title', 'target', 'rel'],
  img: ['src', 'alt', 'title', 'width', 'height'],
  '*': ['class', 'id', 'style'],
}

/**
 * Dangerous URL protocols that should be blocked.
 */
const DANGEROUS_PROTOCOLS = ['javascript:', 'vbscript:', 'data:text/html', 'data:application']

/**
 * Sanitize HTML content to prevent XSS attacks.
 * Uses a simple regex-based approach suitable for basic sanitization.
 * For complex use cases, consider using a library like DOMPurify.
 *
 * @param html - The HTML string to sanitize
 * @param options - Sanitization options
 * @returns Sanitized HTML string
 *
 * @example
 * ```ts
 * sanitizeHtml('<p>Hello</p><script>alert("xss")</script>')
 * // Returns: '<p>Hello</p>'
 *
 * sanitizeHtml('<p onclick="alert()">Hi</p>')
 * // Returns: '<p>Hi</p>'
 * ```
 */
export function sanitizeHtml(html: string, options: SanitizeHtmlOptions = {}): string {
  if (typeof html !== 'string') return ''

  const {
    allowedTags = DEFAULT_ALLOWED_TAGS,
    allowedAttributes = DEFAULT_ALLOWED_ATTRIBUTES,
    allowDataAttributes = false,
    stripAllTags = false,
    maxLength,
  } = options

  // If stripping all tags, just remove them
  if (stripAllTags) {
    const text = html.replace(/<[^>]*>/g, '')
    return maxLength ? text.slice(0, maxLength) : text
  }

  // Remove script, style, and other dangerous tags entirely
  let result = html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    .replace(/<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi, '')
    .replace(/<embed\b[^>]*>/gi, '')
    .replace(/<link\b[^>]*>/gi, '')
    .replace(/<meta\b[^>]*>/gi, '')

  // Remove event handlers (onclick, onload, etc.)
  result = result.replace(/\s*on\w+\s*=\s*["'][^"']*["']/gi, '')
  result = result.replace(/\s*on\w+\s*=\s*[^\s>]*/gi, '')

  // Sanitize URLs in href and src attributes
  result = result.replace(/(href|src)\s*=\s*["']([^"']*)["']/gi, (match, attr, url) => {
    const lowerUrl = url.toLowerCase().trim()
    for (const protocol of DANGEROUS_PROTOCOLS) {
      if (lowerUrl.startsWith(protocol)) {
        return `${attr}="#"` // Replace with safe value
      }
    }
    return match
  })

  // Remove disallowed tags (keep content)
  const tagPattern = /<\/?([a-z][a-z0-9]*)\b[^>]*>/gi
  result = result.replace(tagPattern, (match, tagName) => {
    const lowerTag = tagName.toLowerCase()
    if (!allowedTags.includes(lowerTag)) {
      return '' // Remove the tag but keep content
    }
    return match
  })

  // Clean attributes on allowed tags
  result = result.replace(/<([a-z][a-z0-9]*)\s+([^>]*)>/gi, (match, tagName, attrs) => {
    const lowerTag = tagName.toLowerCase()
    if (!allowedTags.includes(lowerTag)) {
      return match // Already handled above
    }

    const tagAllowedAttrs = [
      ...(allowedAttributes[lowerTag] || []),
      ...(allowedAttributes['*'] || []),
    ]

    // Parse and filter attributes
    const cleanAttrs: string[] = []
    const attrPattern = /([a-z][a-z0-9-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]*))/gi
    let attrMatch

    while ((attrMatch = attrPattern.exec(attrs)) !== null) {
      const attrName = attrMatch[1].toLowerCase()
      const attrValue = attrMatch[2] || attrMatch[3] || attrMatch[4] || ''

      // Check if attribute is allowed
      const isAllowed =
        tagAllowedAttrs.includes(attrName) || (allowDataAttributes && attrName.startsWith('data-'))

      if (isAllowed) {
        // Escape the attribute value
        cleanAttrs.push(`${attrName}="${escapeHtml(attrValue)}"`)
      }
    }

    return cleanAttrs.length > 0 ? `<${tagName} ${cleanAttrs.join(' ')}>` : `<${tagName}>`
  })

  return maxLength ? result.slice(0, maxLength) : result
}

/**
 * Strip all HTML tags and return plain text.
 *
 * @param html - The HTML string
 * @returns Plain text with all tags removed
 */
export function stripHtml(html: string): string {
  return sanitizeHtml(html, { stripAllTags: true })
}

// ============================================================================
// String Sanitization
// ============================================================================

/**
 * Options for string sanitization.
 */
export interface SanitizeStringOptions {
  /** Trim whitespace (default: true) */
  trim?: boolean
  /** Convert to lowercase (default: false) */
  lowercase?: boolean
  /** Convert to uppercase (default: false) */
  uppercase?: boolean
  /** Maximum length (default: unlimited) */
  maxLength?: number
  /** Allowed characters pattern (regex) */
  allowedPattern?: RegExp
  /** Replace disallowed characters with this string */
  replaceWith?: string
  /** Remove control characters (default: true) */
  removeControlChars?: boolean
  /** Normalize Unicode (default: true) */
  normalizeUnicode?: boolean
  /** Collapse multiple spaces into one (default: false) */
  collapseWhitespace?: boolean
}

/**
 * Sanitize a string by removing dangerous characters and normalizing.
 *
 * @param str - The string to sanitize
 * @param options - Sanitization options
 * @returns Sanitized string
 *
 * @example
 * ```ts
 * sanitizeString('  Hello<script>World  ')
 * // Returns: 'Hello&lt;script&gt;World'
 *
 * sanitizeString('user@email.com', { allowedPattern: /[a-z0-9@.]/gi })
 * // Returns: 'useremailcom' (strips disallowed chars)
 * ```
 */
export function sanitizeString(str: string, options: SanitizeStringOptions = {}): string {
  if (typeof str !== 'string') return ''

  const {
    trim = true,
    lowercase = false,
    uppercase = false,
    maxLength,
    allowedPattern,
    replaceWith = '',
    removeControlChars = true,
    normalizeUnicode = true,
    collapseWhitespace = false,
  } = options

  let result = str

  // Normalize Unicode
  if (normalizeUnicode) {
    result = result.normalize('NFC')
  }

  // Remove control characters (except newlines and tabs)
  if (removeControlChars) {
    result = result.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
  }

  // Apply allowed pattern filter
  if (allowedPattern) {
    result = result
      .split('')
      .map((char) => (allowedPattern.test(char) ? char : replaceWith))
      .join('')
  }

  // Escape HTML entities
  result = escapeHtml(result)

  // Collapse whitespace
  if (collapseWhitespace) {
    result = result.replace(/\s+/g, ' ')
  }

  // Trim
  if (trim) {
    result = result.trim()
  }

  // Case transformation
  if (lowercase) {
    result = result.toLowerCase()
  } else if (uppercase) {
    result = result.toUpperCase()
  }

  // Max length
  if (maxLength && result.length > maxLength) {
    result = result.slice(0, maxLength)
  }

  return result
}

/**
 * Sanitize a string for use as a URL slug.
 *
 * @param str - The string to convert to a slug
 * @returns URL-safe slug
 *
 * @example
 * ```ts
 * sanitizeSlug('Hello World!')
 * // Returns: 'hello-world'
 *
 * sanitizeSlug('  Café  Résumé  ')
 * // Returns: 'cafe-resume'
 * ```
 */
export function sanitizeSlug(str: string): string {
  if (typeof str !== 'string') return ''

  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Remove diacritics
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '') // Remove special chars
    .replace(/\s+/g, '-') // Replace spaces with hyphens
    .replace(/-+/g, '-') // Collapse multiple hyphens
    .replace(/^-|-$/g, '') // Remove leading/trailing hyphens
}

/**
 * Sanitize a filename to be safe for filesystem use.
 *
 * @param filename - The filename to sanitize
 * @returns Safe filename
 *
 * @example
 * ```ts
 * sanitizeFilename('my file (1).txt')
 * // Returns: 'my-file-1.txt'
 *
 * sanitizeFilename('../../../etc/passwd')
 * // Returns: 'etc-passwd'
 * ```
 */
export function sanitizeFilename(filename: string): string {
  if (typeof filename !== 'string') return ''

  // Extract extension
  const lastDot = filename.lastIndexOf('.')
  const name = lastDot > 0 ? filename.slice(0, lastDot) : filename
  const ext = lastDot > 0 ? filename.slice(lastDot) : ''

  // Sanitize the name part
  const safeName = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\.\./g, '') // Remove directory traversal
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '-') // Remove dangerous chars
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 200) // Reasonable filename length

  // Sanitize extension
  const safeExt = ext
    .toLowerCase()
    .replace(/[^a-z0-9.]/g, '')
    .slice(0, 10)

  return safeName + safeExt || 'unnamed'
}

// ============================================================================
// Object Sanitization
// ============================================================================

/**
 * Options for object sanitization.
 */
export interface SanitizeObjectOptions {
  /** Sanitize string values (default: true) */
  sanitizeStrings?: boolean
  /** String sanitization options */
  stringOptions?: SanitizeStringOptions
  /** Fields to skip sanitization */
  skipFields?: string[]
  /** Fields containing HTML (will use HTML sanitization) */
  htmlFields?: string[]
  /** HTML sanitization options */
  htmlOptions?: SanitizeHtmlOptions
  /** Maximum depth for nested objects (default: 10) */
  maxDepth?: number
  /** Remove null/undefined values (default: false) */
  removeEmpty?: boolean
  /** Remove fields with these names */
  removeFields?: string[]
}

/**
 * Recursively sanitize all string values in an object.
 *
 * @param obj - The object to sanitize
 * @param options - Sanitization options
 * @returns Sanitized object
 *
 * @example
 * ```ts
 * sanitizeObject({
 *   name: '  John<script>  ',
 *   bio: '<p>Hello</p><script>bad</script>',
 *   nested: { value: '  test  ' },
 * }, {
 *   htmlFields: ['bio'],
 * })
 * // Returns: {
 * //   name: 'John&lt;script&gt;',
 * //   bio: '<p>Hello</p>',
 * //   nested: { value: 'test' },
 * // }
 * ```
 */
export function sanitizeObject<T extends Record<string, unknown>>(
  obj: T,
  options: SanitizeObjectOptions = {},
  depth = 0,
): T {
  const {
    sanitizeStrings = true,
    stringOptions = {},
    skipFields = [],
    htmlFields = [],
    htmlOptions = {},
    maxDepth = 10,
    removeEmpty = false,
    removeFields = [],
  } = options

  if (depth > maxDepth) {
    return obj
  }

  if (obj === null || obj === undefined) {
    return obj
  }

  if (Array.isArray(obj)) {
    return obj.map((item) => {
      if (typeof item === 'object' && item !== null) {
        return sanitizeObject(item as Record<string, unknown>, options, depth + 1)
      }
      if (typeof item === 'string' && sanitizeStrings) {
        return sanitizeString(item, stringOptions)
      }
      return item
    }) as unknown as T
  }

  if (typeof obj !== 'object') {
    return obj
  }

  const result: Record<string, unknown> = {}

  for (const [key, value] of Object.entries(obj)) {
    // Skip removed fields
    if (removeFields.includes(key)) {
      continue
    }

    // Skip null/undefined if removeEmpty is true
    if (removeEmpty && (value === null || value === undefined || value === '')) {
      continue
    }

    // Skip sanitization for specified fields
    if (skipFields.includes(key)) {
      result[key] = value
      continue
    }

    // Handle different value types
    if (typeof value === 'string') {
      if (htmlFields.includes(key)) {
        result[key] = sanitizeHtml(value, htmlOptions)
      } else if (sanitizeStrings) {
        result[key] = sanitizeString(value, stringOptions)
      } else {
        result[key] = value
      }
    } else if (Array.isArray(value)) {
      result[key] = sanitizeObject(value as unknown as Record<string, unknown>, options, depth + 1)
    } else if (typeof value === 'object' && value !== null) {
      result[key] = sanitizeObject(value as Record<string, unknown>, options, depth + 1)
    } else {
      result[key] = value
    }
  }

  return result as T
}

// ============================================================================
// SQL Injection Prevention
// ============================================================================

/**
 * Escape a string for safe use in SQL queries.
 * Note: Always prefer parameterized queries over escaping!
 *
 * @param str - The string to escape
 * @returns Escaped string
 */
export function escapeSql(str: string): string {
  if (typeof str !== 'string') return ''

  return str
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "''")
    .replace(/"/g, '\\"')
    .replace(/\x00/g, '\\0')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\x1a/g, '\\Z')
}

// ============================================================================
// Email & URL Validation
// ============================================================================

/**
 * Sanitize and validate an email address.
 *
 * @param email - The email to sanitize
 * @returns Sanitized email or null if invalid
 */
export function sanitizeEmail(email: string): string | null {
  if (typeof email !== 'string') return null

  const sanitized = email.toLowerCase().trim()

  // Basic email validation pattern
  const emailPattern = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i
  if (!emailPattern.test(sanitized)) {
    return null
  }

  return sanitized
}

/**
 * Sanitize a URL to prevent XSS via javascript: or data: URLs.
 *
 * @param url - The URL to sanitize
 * @param allowedProtocols - Allowed URL protocols (default: http, https, mailto)
 * @returns Sanitized URL or null if dangerous
 */
export function sanitizeUrl(
  url: string,
  allowedProtocols = ['http:', 'https:', 'mailto:', 'tel:'],
): string | null {
  if (typeof url !== 'string') return null

  const trimmed = url.trim()

  // Handle relative URLs
  if (trimmed.startsWith('/') || trimmed.startsWith('#') || trimmed.startsWith('.')) {
    return trimmed
  }

  try {
    const parsed = new URL(trimmed)
    if (allowedProtocols.includes(parsed.protocol)) {
      return parsed.href
    }
    return null // Dangerous protocol
  } catch {
    // Not a valid absolute URL, could be relative
    // If it doesn't look like a protocol, allow it
    if (!/^[a-z]+:/i.test(trimmed)) {
      return trimmed
    }
    return null
  }
}

// ============================================================================
// Number Sanitization
// ============================================================================

/**
 * Sanitize a value to a safe integer.
 *
 * @param value - The value to sanitize
 * @param options - Options for sanitization
 * @returns Sanitized integer or default value
 */
export function sanitizeInteger(
  value: unknown,
  options: { min?: number; max?: number; default?: number } = {},
): number {
  const {
    min = Number.MIN_SAFE_INTEGER,
    max = Number.MAX_SAFE_INTEGER,
    default: defaultValue = 0,
  } = options

  const num = typeof value === 'string' ? parseInt(value, 10) : Number(value)

  if (isNaN(num) || !isFinite(num)) {
    return defaultValue
  }

  return Math.max(min, Math.min(max, Math.trunc(num)))
}

/**
 * Sanitize a value to a safe float.
 *
 * @param value - The value to sanitize
 * @param options - Options for sanitization
 * @returns Sanitized float or default value
 */
export function sanitizeFloat(
  value: unknown,
  options: { min?: number; max?: number; default?: number; precision?: number } = {},
): number {
  const { min = -Infinity, max = Infinity, default: defaultValue = 0, precision } = options

  const num = typeof value === 'string' ? parseFloat(value) : Number(value)

  if (isNaN(num) || !isFinite(num)) {
    return defaultValue
  }

  let result = Math.max(min, Math.min(max, num))

  if (precision !== undefined) {
    const factor = Math.pow(10, precision)
    result = Math.round(result * factor) / factor
  }

  return result
}
