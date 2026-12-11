/**
 * Strips HTML tags and known XSS vectors from user-generated plain text.
 *
 * Payload stores `text` and `textarea` fields as plain strings. If a user
 * submits content containing HTML markup, it could be rendered unsafely by
 * frontends that use `innerHTML` / `dangerouslySetInnerHTML`. This utility
 * removes such markup before the content reaches the database.
 *
 * NOTE: This is NOT a substitute for proper output escaping in the frontend.
 * Always use React's default text rendering (not `dangerouslySetInnerHTML`)
 * for user-generated content. This is a defence-in-depth layer.
 */

/**
 * Removes HTML tags and decodes a subset of common HTML entities from a string.
 * Returns the original value unchanged for `null`, `undefined`, and non-strings.
 */
export function stripHtml(value: unknown): unknown {
  if (value === null || value === undefined || typeof value !== 'string') {
    return value
  }

  return value
    // Remove <script> blocks (including content)
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    // Remove <style> blocks (including content)
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    // Remove all remaining HTML tags
    .replace(/<[^>]+>/g, '')
    // Decode the most common HTML entities
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim()
}
