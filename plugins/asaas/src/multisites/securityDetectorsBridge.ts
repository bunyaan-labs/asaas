import type { Payload } from 'payload'
import {
  MULTISITES_CUSTOM_CONFIG_KEY,
  trackCsrfRejection,
  trackFailedLoginAttempt,
  trackRateLimitRejection,
  trackWebhookSignatureFailure,
} from '@bunyaan/payload-multisites'

let activeAgentPayload: Payload | null = null

function isMultisitesAgentEnabled(payload?: Payload | null): boolean {
  if (!payload) return false
  const opts = (payload.config?.custom as Record<string, any> | undefined)?.[
    MULTISITES_CUSTOM_CONFIG_KEY
  ]
  if (!opts || opts.enabled === false) return false
  return opts.role === 'agent' || opts.role === 'both'
}

export function setActiveMultisitesAgentPayload(payload: Payload | null): void {
  activeAgentPayload = payload && isMultisitesAgentEnabled(payload) ? payload : null
}

export function getActiveMultisitesAgentPayload(): Payload | null {
  return activeAgentPayload
}

export function notifyMultisitesFailedLogin(
  payload: Payload | null | undefined,
  args: { ip?: string; email?: string; isAdminAccount?: boolean },
): boolean {
  try {
    if (!isMultisitesAgentEnabled(payload)) return false
    return trackFailedLoginAttempt(payload!, args)
  } catch {
    return false
  }
}

export function notifyMultisitesWebhookSignatureFailure(
  payload: Payload | null | undefined,
  args: { source: string; ip?: string },
): boolean {
  try {
    if (!isMultisitesAgentEnabled(payload)) return false
    return trackWebhookSignatureFailure(payload!, args)
  } catch {
    return false
  }
}

export function notifyMultisitesRateLimitRejection(
  args: { ip?: string; route?: string },
  payloadOverride?: Payload | null,
): boolean {
  try {
    const payload = payloadOverride ?? activeAgentPayload
    if (!isMultisitesAgentEnabled(payload)) return false
    return trackRateLimitRejection(payload!, args)
  } catch {
    return false
  }
}

export function notifyMultisitesCsrfRejection(
  args: { ip?: string; origin?: string },
  payloadOverride?: Payload | null,
): boolean {
  try {
    const payload = payloadOverride ?? activeAgentPayload
    if (!isMultisitesAgentEnabled(payload)) return false
    return trackCsrfRejection(payload!, args)
  } catch {
    return false
  }
}
