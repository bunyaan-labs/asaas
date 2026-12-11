/**
 * Frontend Editor AI Rewrite Client Stub
 *
 * Provides a typed client for the POST /api/ai/rewrite endpoint.
 * Full RewriteMenu.tsx UI is deferred to a future phase.
 */

export const REWRITE_ENDPOINT = '/api/ai/rewrite' as const

export type RewriteAction = 'rewrite' | 'shorten' | 'translate'

export interface RewriteRequest {
  text: string
  action: RewriteAction
  targetLocale?: string
  context?: string
}

export interface RewriteResponse {
  result: string
  error?: string
}

/**
 * Posts a rewrite request to the AI rewrite endpoint.
 * Returns the rewritten text or throws if the request fails.
 */
export async function requestRewrite(
  text: string,
  action: RewriteAction,
  context?: string,
  targetLocale?: string,
): Promise<string> {
  const response = await fetch(REWRITE_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, action, context, targetLocale } satisfies RewriteRequest),
  })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    throw new Error((body as RewriteResponse).error ?? `Rewrite request failed: ${response.status}`)
  }
  const data: RewriteResponse = await response.json()
  return data.result
}
