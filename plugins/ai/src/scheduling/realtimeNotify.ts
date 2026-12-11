import 'only-server'
import type { Payload } from 'payload'

/**
 * Minimal contract for the optional `@bunyaan/payload-realtime` `notify()`
 * dispatcher exposed on `payload.config.custom.realtimeNotify`.
 */
export interface OptionalRealtimeNotifyArgs {
  event: string
  channels: string[]
  recipients: Array<{ userId: string }>
  subject: string
  content: string
  cta?: { label: string; url: string }
}

type RealtimeNotifyFn = (options: {
  payload: Payload
  event: string
  channels: string[]
  recipients: Array<{ userId: string }>
  subject: string
  content: string
  cta?: { url: string; buttonLabel: string }
}) => Promise<unknown>

/**
 * Dispatches a notification via `@bunyaan/payload-realtime` when that plugin
 * is mounted on the active Payload instance.
 *
 * Uses `payload.config.custom.realtimeNotify` instead of a dynamic `import()`
 * so bundlers (Next.js Turbopack / Webpack) never emit `Module not found`
 * warnings when `@bunyaan/payload-ai` is installed standalone.
 *
 * @returns `true` if the realtime dispatcher was invoked, `false` if unavailable.
 */
export async function dispatchOptionalRealtimeNotification(
  payload: unknown,
  args: OptionalRealtimeNotifyArgs,
): Promise<boolean> {
  const realtimeNotify = (
    payload as { config?: { custom?: { realtimeNotify?: unknown } } } | null | undefined
  )?.config?.custom?.realtimeNotify

  if (typeof realtimeNotify !== 'function') {
    return false
  }

  await (realtimeNotify as RealtimeNotifyFn)({
    payload: payload as Payload,
    event: args.event,
    channels: args.channels,
    recipients: args.recipients,
    subject: args.subject,
    content: args.content,
    cta: args.cta ? { url: args.cta.url, buttonLabel: args.cta.label } : undefined,
  })

  return true
}
