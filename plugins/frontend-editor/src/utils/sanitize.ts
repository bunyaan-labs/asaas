/**
 * Server-side text sanitization for inline-edit values.
 *
 * Runs before any value is written to the database. Two modes:
 *
 *  - `stripHtml`   (default) — removes all HTML tags entirely, leaving plain text.
 *                  Use for fields that store plain strings (titles, labels, etc.).
 *
 *  - `allowBasic`  — keeps a narrow allowlist of safe inline tags (b, i, em, strong,
 *                  br, u, s, code, span) while stripping everything else including all
 *                  event handlers and dangerous attributes. Use for rich-text snippets.
 */

const VOID_TAGS = [
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'form',
  'input',
  'button',
  'select',
  'textarea',
  'link',
  'meta',
  'base',
  'noscript',
  'template',
] as const

const ALLOWED_TAGS = new Set([
  'b',
  'i',
  'em',
  'strong',
  'u',
  's',
  'del',
  'ins',
  'code',
  'kbd',
  'samp',
  'br',
  'span',
  'mark',
  'small',
])

const ALLOWED_ATTRS = new Set(['class', 'dir', 'lang'])
const VOID_TAG_PATTERN = VOID_TAGS.join('|')
const VOID_BLOCK_RE = new RegExp(`<(${VOID_TAG_PATTERN})\\b[^>]*>[\\s\\S]*?<\\/\\1\\s*>`, 'gi')
const VOID_SELF_OR_UNCLOSED_RE = new RegExp(`<\\/?(${VOID_TAG_PATTERN})\\b[^>]*>?`, 'gi')
const OPEN_TAG_RE = /<([a-zA-Z][a-zA-Z0-9-]*)(\s[^>]*)?\s*\/?>/g
const CLOSE_TAG_RE = /<\/([a-zA-Z][a-zA-Z0-9-]*)\s*>/g
const ALLOWED_ATTR_EXTRACT_RE = /\b([a-zA-Z-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g
const DANGEROUS_VALUE_RE = /(?:javascript\s*:|data\s*:|vbscript\s*:|expression\s*\()/i
const MAX_SANITIZE_PASSES = 10

function filterSafeAttributes(attrStr: string): string {
  if (!attrStr) return ''
  const parts: string[] = []
  let match: RegExpExecArray | null
  ALLOWED_ATTR_EXTRACT_RE.lastIndex = 0
  while ((match = ALLOWED_ATTR_EXTRACT_RE.exec(attrStr)) !== null) {
    const attrName = match[1]!.toLowerCase()
    const attrValue = (match[2] ?? match[3] ?? '').trim()
    if (!ALLOWED_ATTRS.has(attrName)) continue
    if (DANGEROUS_VALUE_RE.test(attrValue)) continue
    const safeVal = attrValue.replace(/"/g, '&quot;')
    parts.push(`${attrName}="${safeVal}"`)
  }
  return parts.join(' ')
}

/**
 * Removes all HTML tags, returning plain text.
 * Decodes tag-delimiter entities before stripping tags in a fixed-point loop
 * so encoded/nested payloads like `&lt;script&gt;` or `<scr<script>ipt>` are
 * stripped rather than reconstructed.
 */
function stripAllHtml(value: string): string {
  let result = value
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;/gi, "'")
    .replace(/&nbsp;/gi, ' ')

  for (let pass = 0; pass < MAX_SANITIZE_PASSES; pass++) {
    const next = result
      .replace(/<(script|style|noscript|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
      .replace(/<\/?[a-zA-Z][a-zA-Z0-9-]*(?:\s[^>]*)?\s*\/?>/g, '')
      .replace(/<\/?[a-zA-Z][a-zA-Z0-9-]*\b[^>]*$/gi, '')
    if (next === result) break
    result = next
  }

  return result.replace(/&amp;/gi, '&').trim()
}

/**
 * Strips dangerous tags/attributes while keeping an allowlist of safe inline tags.
 * Runs in a fixed-point loop and reconstructs only allowlisted attributes.
 */
function allowBasicHtml(value: string): string {
  let result = value

  for (let pass = 0; pass < MAX_SANITIZE_PASSES; pass++) {
    let next = result.replace(VOID_BLOCK_RE, '').replace(VOID_SELF_OR_UNCLOSED_RE, '')

    next = next.replace(OPEN_TAG_RE, (_match, tagName: string, attrStr: string = '') => {
      const tag = tagName.toLowerCase()
      if (!ALLOWED_TAGS.has(tag)) return ''
      const safeAttrs = filterSafeAttributes(attrStr)
      return safeAttrs ? `<${tag} ${safeAttrs}>` : `<${tag}>`
    })

    next = next.replace(CLOSE_TAG_RE, (_match, tagName: string) => {
      const tag = tagName.toLowerCase()
      return ALLOWED_TAGS.has(tag) ? `</${tag}>` : ''
    })

    if (next === result) break
    result = next
  }

  return result.trim()
}

export type SanitizeMode = 'stripHtml' | 'allowBasic'

/**
 * Sanitizes a text value before it is persisted via an inline-edit endpoint.
 */
export function sanitizeText(value: string, mode: SanitizeMode = 'stripHtml'): string {
  if (typeof value !== 'string') return ''
  return mode === 'allowBasic' ? allowBasicHtml(value) : stripAllHtml(value)
}
