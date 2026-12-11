import type { Payload } from 'payload'

/**
 * Logs a structured warning when a notification channel is disabled,
 * unconfigured, or unreachable so the normal workflow continues without throwing
 * while still alerting developers and admins in server logs.
 */
export function logChannelWarning(
  payload: Payload | undefined,
  channel: string,
  message: string,
  meta?: Record<string, unknown>,
): void {
  const formatted = `[notifications:${channel}] ${message}`
  if (payload?.logger?.warn) {
    if (meta && Object.keys(meta).length > 0) {
      payload.logger.warn({ ...meta, channel, msg: formatted })
    } else {
      payload.logger.warn(formatted)
    }
    return
  }

  if (meta && Object.keys(meta).length > 0) {
    console.warn(formatted, meta)
  } else {
    console.warn(formatted)
  }
}

/**
 * Logs a structured failure warning (never throws) when a channel encounters an
 * unexpected runtime or network error.
 */
export function logChannelError(
  payload: Payload | undefined,
  channel: string,
  message: string,
  error?: unknown,
  meta?: Record<string, unknown>,
): string {
  const errorMessage = error instanceof Error ? error.message : String(error ?? 'Unknown error')
  const formatted = `[notifications:${channel}] ${message}: ${errorMessage}`

  if (payload?.logger?.warn) {
    payload.logger.warn({
      ...(meta || {}),
      channel,
      error: errorMessage,
      msg: formatted,
    })
  } else {
    console.warn(formatted, meta || '')
  }

  return errorMessage
}
