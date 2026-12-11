import type { Payload } from 'payload'
import type { AuditResult } from '../../types'

export interface RecordNetworkAuditInput {
  siteDocId?: string | number
  actorId?: string | number
  actorEmail?: string
  action: string
  params?: Record<string, unknown>
  result: AuditResult
  durationMs?: number
  ipAddress?: string
  errorMessage?: string
}

const REDACTED_KEYS = ['secret', 'token', 'password', 'ticket', 'key', 'authorization', 'cookie']

export function redactAuditParams(
  params?: Record<string, unknown>,
): Record<string, unknown> | undefined {
  if (!params || typeof params !== 'object') return undefined
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(params)) {
    const lower = k.toLowerCase()
    if (REDACTED_KEYS.some((rk) => lower.includes(rk))) {
      out[k] = '[REDACTED]'
    } else {
      out[k] = v
    }
  }
  return out
}

export async function recordNetworkAuditLog(
  payload: Payload,
  entry: RecordNetworkAuditInput,
): Promise<void> {
  try {
    await (payload.create as any)({
      collection: 'multisites-audit-logs',
      data: {
        site: entry.siteDocId,
        actor: entry.actorId,
        actorEmail: entry.actorEmail,
        action: entry.action,
        params: redactAuditParams(entry.params),
        result: entry.result,
        durationMs: entry.durationMs,
        ipAddress: entry.ipAddress,
        errorMessage: entry.errorMessage,
        executedAt: new Date().toISOString(),
      },
      overrideAccess: true,
    })
  } catch (err) {
    payload.logger?.warn?.(
      `[@bunyaan/payload-multisites] Failed to write audit log: ${
        err instanceof Error ? err.message : String(err)
      }`,
    )
  }
}
