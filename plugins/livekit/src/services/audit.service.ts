import 'only-server'
import type { BasePayload } from 'payload'

export type LiveAuditEventType =
  | 'session_started'
  | 'patient_joined'
  | 'practitioner_joined'
  | 'consent_captured'
  | 'session_ended'
  | 'recording_started'
  | 'recording_stopped'
  | 'participant_removed'
  | 'e2ee_enabled'
  | 'access_denied'

export interface WriteLiveAuditLogOptions {
  payload: BasePayload
  eventType: LiveAuditEventType
  roomId?: string | number | null
  userId?: string | number | null
  participantIdentity?: string | null
  ipAddress?: string | null
  userAgent?: string | null
  consentText?: string | null
  metadata?: Record<string, unknown>
}

export function getRequestClientMeta(req?: { headers?: Headers | { get?: (name: string) => string | null } }): {
  ipAddress: string | null
  userAgent: string | null
} {
  const getHeader = (name: string): string | null => req?.headers?.get?.(name) ?? null
  const forwarded = getHeader('x-forwarded-for')
  const ipAddress = forwarded
    ? forwarded.split(',')[0]?.trim() || null
    : getHeader('x-real-ip')
  const userAgent = getHeader('user-agent')
  return { ipAddress, userAgent }
}

/**
 * Appends an immutable record to `live-audit-logs` when the collection is enabled.
 * Never throws so auditing issues cannot break live room flows.
 */
export async function writeLiveAuditLog(options: WriteLiveAuditLogOptions): Promise<void> {
  const {
    payload,
    eventType,
    roomId,
    userId,
    participantIdentity,
    ipAddress,
    userAgent,
    consentText,
    metadata,
  } = options

  const collections = (payload as { collections?: Record<string, unknown> }).collections
  if (!collections || !('live-audit-logs' in collections)) {
    return
  }

  try {
    await payload.create({
      collection: 'live-audit-logs' as any,
      overrideAccess: true,
      data: {
        eventType,
        ...(roomId ? { room: roomId } : {}),
        ...(userId ? { user: userId } : {}),
        ...(participantIdentity ? { participantIdentity } : {}),
        ...(ipAddress ? { ipAddress } : {}),
        ...(userAgent ? { userAgent } : {}),
        ...(consentText ? { consentText } : {}),
        ...(metadata ? { metadata } : {}),
      } as any,
    })
  } catch (err) {
    console.warn('[@bunyaan/payload-livekit] Failed to write audit log:', err)
  }
}
