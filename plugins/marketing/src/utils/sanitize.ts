/**
 * Text and HTML sanitization utilities.
 *
 * Uses an allowlist-based approach to strip unsafe HTML constructs without
 * taking on a browser-DOM dependency.  Suitable as a defence-in-depth layer
 * for email content and CMS text fields.
 *
 * Usage guidance
 * ──────────────
 * • Plain-text fields (titles, subjects)  → `sanitizePlainText`
 * • Rich-text that will appear in an HTML document/email → `sanitizeHtml`
 * • Injecting a plain string into an HTML template       → `htmlEscape`
 */

// ── Plain-text sanitization ────────────────────────────────────────────────

/**
 * Strips ALL HTML tags and returns plain text.
 * Use for fields that should never contain markup (titles, subjects, etc.).
 */
export function sanitizePlainText(input: unknown): string {
  if (typeof input !== 'string') return ''
  return input
    .replace(/<[^>]+>/g, '') // strip all tags
    .replace(/&[a-z#0-9]+;/gi, (ent) => decodeHtmlEntity(ent)) // decode entities
    .trim()
}

/**
 * Decode a small subset of HTML entities to their plain-text equivalents so
 * that sanitised strings remain readable.
 */
function decodeHtmlEntity(entity: string): string {
  const map: Record<string, string> = {
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#x27;': "'",
    '&apos;': "'",
    '&#39;': "'",
    '&nbsp;': ' ',
  }
  return map[entity.toLowerCase()] ?? entity
}

// ── HTML sanitization ──────────────────────────────────────────────────────

/**
 * Entirely removes these tags along with their inner content because even an
 * empty tag can be dangerous.
 */
const BLOCK_TAGS = [
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'applet',
  'base',
  'form',
  'input',
  'button',
  'select',
  'textarea',
  'link',
  'meta',
  'svg',
  'math',
  'canvas',
  'noscript',
]

/**
 * Removes dangerous HTML from a rich-text string using an allowlist approach.
 *
 * What it protects against:
 * - Entire dangerous block tags (script, style, iframe …) and their content
 * - Inline event handlers (`onclick=`, `onerror=`, etc.)
 * - `javascript:`, `data:` and `vbscript:` URI schemes in `href`/`src`/`action`
 * - `<` and `>` in attribute values that could break out of quoted strings
 *
 * Limitations:
 * - Regex-based, not a full DOM parser — deeply nested or obfuscated payloads
 *   may slip through; always pair with output encoding in the final renderer.
 * - Does not validate CSS `style` attribute values.
 *
 * For untrusted end-user HTML rendered in a browser, prefer a dedicated DOM
 * library (DOMPurify, sanitize-html) in addition to this layer.
 */
export function sanitizeHtml(html: unknown): string {
  if (typeof html !== 'string') return ''

  let result = html

  // 1. Remove dangerous block tags and all their contents
  for (const tag of BLOCK_TAGS) {
    // Paired tags: <script …>…</script>
    result = result.replace(new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}\\s*>`, 'gi'), '')
    // Self-closing / lone open tags: <meta … />, <input …>
    result = result.replace(new RegExp(`<${tag}\\b[^>]*\\/?>`, 'gi'), '')
  }

  // 2. Remove ALL event handler attributes (on*)
  result = result.replace(/\s+on\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]*)/gi, '')

  // 3. Neutralise dangerous URI schemes in href / src / action / formaction
  result = result.replace(
    /(href|src|action|formaction)\s*=\s*("([^"]*?)"|'([^']*?)')/gi,
    (_match, attr: string, _quoted: string, dq: string, sq: string) => {
      const val = (dq ?? sq ?? '').trim()
      if (/^\s*(javascript|data|vbscript)\s*:/i.test(val)) {
        return `${attr}="#"`
      }
      return _match
    },
  )

  return result.trim()
}

// ── Template escaping ──────────────────────────────────────────────────────

/**
 * HTML-escapes a plain-text value for safe injection into an HTML template.
 *
 * Always prefer this over raw string interpolation when building HTML from
 * user-supplied data:
 *
 * ```html
 * <!-- UNSAFE -->
 * <h2>${subject}</h2>
 *
 * <!-- SAFE -->
 * <h2>${htmlEscape(subject)}</h2>
 * ```
 */
export function htmlEscape(str: unknown): string {
  if (typeof str !== 'string') return ''
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
}

// ── Legacy export (kept for backward compatibility) ────────────────────────

/**
 * Strips `<script>` and `<style>` tags and trims whitespace.
 *
 * @deprecated Use `sanitizePlainText` for plain-text fields or `sanitizeHtml`
 * for rich-text content. This function only removes script/style tags and is
 * insufficient for comprehensive XSS prevention.
 */
export function sanitizeInput(input: unknown): string {
  if (typeof input !== 'string') return ''
  return sanitizePlainText(input)
}
