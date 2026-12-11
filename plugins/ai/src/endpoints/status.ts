import type { Endpoint, PayloadRequest } from 'payload'

/**
 * GET /api/ai/status
 *
 * Lightweight endpoint available to any authenticated user.
 * Returns:
 *  - ready:      true when at least one provider is enabled (determines launcher visibility)
 *  - configured: true when ready AND the chat model slot is assigned (determines panel UX)
 *  - issues:     human-readable list of configuration problems to show the admin
 */

export interface AIStatusResponse {
  ready: boolean
  configured: boolean
  issues: string[]
}

async function handler(req: PayloadRequest): Promise<Response> {
  if (!req.user) {
    return Response.json({ ready: false, configured: false, issues: [] }, { status: 401 })
  }

  try {
    const settings = await req.payload.findGlobal({
      slug: 'ai-settings',
      depth: 0,
      overrideAccess: true, // only exposes ready/configured flags, not credentials
    })

    const providers = (settings as { providers?: Array<{ enabled?: boolean }> })?.providers ?? []
    const hasEnabledProvider = providers.some((p) => p.enabled !== false)

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const slots = ((settings as any)?.slots ?? {}) as Record<
      string,
      { providerId?: string; modelId?: string } | undefined
    >
    const chatSlot = slots?.chat
    const hasChatModel = !!(chatSlot?.providerId && chatSlot?.modelId)

    const issues: string[] = []
    if (!hasEnabledProvider) {
      issues.push('No AI provider is configured. Add and enable one in AI Settings → Providers.')
    } else if (!hasChatModel) {
      issues.push(
        'No chat model is selected. Go to AI Settings → Slots and assign a model to the Chat slot.',
      )
    }

    const ready = hasEnabledProvider
    const configured = hasEnabledProvider && hasChatModel

    return Response.json({ ready, configured, issues } satisfies AIStatusResponse)
  } catch {
    // Settings global not saved yet — treat as not ready
    return Response.json({ ready: false, configured: false, issues: [] })
  }
}

export const statusEndpoint: Endpoint = {
  path: '/ai/status',
  method: 'get',
  handler,
}
