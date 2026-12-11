/**
 * Secure JSON response helpers for inline-edit endpoints.
 *
 * Wraps every API response with a consistent set of security headers:
 *
 *  - `X-Content-Type-Options: nosniff`
 *    Prevents browsers from MIME-sniffing the response away from the
 *    declared `application/json` content type.
 *
 *  - `Cache-Control: no-store`
 *    Ensures sensitive mutation responses (edit results, error details)
 *    are never cached by the browser or intermediate proxies.
 *
 * Use `secureJsonResponse` instead of `Response.json()` in every endpoint
 * handler so security headers are applied uniformly.
 */

/** Security headers added to every endpoint response. */
const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-store',
}

/**
 * Returns a JSON `Response` with the given body and status, plus security headers.
 *
 * @param body   - Any JSON-serialisable value.
 * @param init   - Optional `ResponseInit` (e.g. `{ status: 400 }`).
 */
export function secureJsonResponse(body: unknown, init?: ResponseInit): Response {
  const headers = new Headers(init?.headers)
  headers.set('Content-Type', 'application/json')
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    headers.set(key, value)
  }
  return new Response(JSON.stringify(body), { ...init, headers })
}
