import type { Endpoint } from 'payload'
import { EgressStatus } from 'livekit-server-sdk'
import { resolveRuntimeLiveKitConfig } from '../config'
import {
  isPrimaryBroadcastHostLeaving,
  verifyAndParseWebhook,
  resolveRoomStatusFromEvent,
} from '../services/webhook.service'
import { deleteLiveKitRoom, sendRoomData } from '../services/room.service'
import { encodeDataPacket, LIVEKIT_DATA_TOPICS } from '../sdk/protocol'
import { extractRelationId } from '../services/authz.service'
import { writeLiveAuditLog } from '../services/audit.service'

function computeEgressDurationSeconds(startedAtRaw: unknown, endedAtRaw: unknown): number {
  const started = Number(startedAtRaw ?? 0)
  const ended = Number(endedAtRaw ?? 0)
  if (!Number.isFinite(started) || !Number.isFinite(ended) || ended <= started) {
    return 0
  }
  const delta = ended - started
  // LiveKit Egress timestamps are Unix nanoseconds; fall back to ms if small
  return delta > 1e9 ? Math.round(delta / 1_000_000_000) : Math.max(0, Math.round(delta / 1_000))
}

export function createWebhookEndpoint(basePath: string): Endpoint[] {
  return [
    /**
     * POST /api/livekit/webhooks
     * Receives and processes HMAC-verified lifecycle events from LiveKit server.
     */
    {
      path: `${basePath}/webhooks`,
      method: 'post',
      handler: async (req) => {
        try {
          const body = await req.text?.()
          if (!body) return Response.json({ error: 'Empty body' }, { status: 400 })

          const authHeader = req.headers.get?.('Authorization') ?? null

          let event: Awaited<ReturnType<typeof verifyAndParseWebhook>>
          try {
            event = await verifyAndParseWebhook(body, authHeader, req.payload)
          } catch {
            return Response.json({ error: 'Webhook verification failed' }, { status: 401 })
          }

          const eventName = event.event ?? ''

          // ── room_started / room_finished ─────────────────────────────────
          if ((eventName === 'room_started' || eventName === 'room_finished') && event.room?.name) {
            const matchedRooms = await req.payload.find({
              collection: 'live-rooms' as any,
              where: { livekitRoomName: { equals: event.room.name } },
              limit: 1,
              depth: 0,
              overrideAccess: true,
            })
            const roomDoc = matchedRooms.docs[0] as any
            const newStatus = resolveRoomStatusFromEvent(eventName, roomDoc)

            if (roomDoc && newStatus && roomDoc.status !== newStatus) {
              await req.payload.update({
                collection: 'live-rooms' as any,
                id: String(roomDoc.id),
                data: { status: newStatus } as any,
                overrideAccess: true,
                context: { internalLiveKitRead: true },
              })

              await writeLiveAuditLog({
                payload: req.payload,
                eventType: newStatus === 'live' ? 'session_started' : 'session_ended',
                roomId: roomDoc.id,
                metadata: { livekitRoomName: event.room.name, event: eventName },
              })
            }
          }

          // ── participant_joined ────────────────────────────────────────────
          if (eventName === 'participant_joined' && event.room?.name && event.participant) {
            const rooms = await req.payload.find({
              collection: 'live-rooms' as any,
              where: { livekitRoomName: { equals: event.room.name } },
              limit: 1,
              depth: 0,
              overrideAccess: true,
            })
            const roomDoc = rooms.docs[0] as any
            if (roomDoc) {
              const identity = event.participant.identity ?? ''
              const linkedUserId = identity.startsWith('user_') ? identity.slice(5) : undefined
              await req.payload.create({
                collection: 'live-sessions' as any,
                overrideAccess: true,
                data: {
                  room: roomDoc.id,
                  ...(linkedUserId ? { user: linkedUserId } : {}),
                  participantIdentity: identity,
                  participantName: event.participant.name ?? '',
                  joinedAt: new Date().toISOString(),
                } as any,
              })

              const isHost = Boolean(
                linkedUserId && extractRelationId(roomDoc.host) === linkedUserId,
              )
              await writeLiveAuditLog({
                payload: req.payload,
                eventType: isHost ? 'practitioner_joined' : 'patient_joined',
                roomId: roomDoc.id,
                userId: linkedUserId,
                participantIdentity: identity,
              })
            }
          }

          // ── participant_left ──────────────────────────────────────────────
          if (eventName === 'participant_left' && event.room?.name && event.participant) {
            const sessions = await req.payload.find({
              collection: 'live-sessions' as any,
              where: {
                and: [
                  { participantIdentity: { equals: event.participant.identity } },
                  { leftAt: { exists: false } },
                ],
              },
              limit: 1,
              sort: '-joinedAt',
              overrideAccess: true,
            })
            const sessionDoc = sessions.docs[0] as any
            if (sessionDoc) {
              const joinedAt = new Date(sessionDoc.joinedAt as string).getTime()
              const leftAt = Date.now()
              const durationSeconds = Math.max(0, Math.round((leftAt - joinedAt) / 1000))
              await req.payload.update({
                collection: 'live-sessions' as any,
                id: String(sessionDoc.id),
                overrideAccess: true,
                data: {
                  leftAt: new Date(leftAt).toISOString(),
                  durationSeconds,
                } as any,
              })

              try {
                const config = await resolveRuntimeLiveKitConfig(req.payload)
                const identity = event.participant.identity ?? ''
                const userId =
                  extractRelationId(sessionDoc.user) ??
                  (identity.startsWith('user_') ? identity.slice(5) : undefined)
                await config.hooks?.onSessionEnded?.({
                  payload: req.payload,
                  roomId: extractRelationId(sessionDoc.room) ?? undefined,
                  livekitRoomName: event.room.name,
                  userId,
                  participantIdentity: identity,
                  durationSeconds,
                })
              } catch (hookErr) {
                console.warn('[@bunyaan/payload-livekit] onSessionEnded hook failed:', hookErr)
              }
            }

            // If the primary host leaves an active live broadcast in any way,
            // end the broadcast immediately for all remaining participants & co-hosts.
            try {
              const matchedRooms = await req.payload.find({
                collection: 'live-rooms' as any,
                where: { livekitRoomName: { equals: event.room.name } },
                limit: 1,
                depth: 0,
                overrideAccess: true,
                context: { internalLiveKitRead: true },
              })
              const roomDoc = matchedRooms?.docs?.[0] as any
              if (isPrimaryBroadcastHostLeaving(event.participant, roomDoc)) {
                try {
                  await sendRoomData(
                    event.room.name,
                    encodeDataPacket({
                      type: 'room',
                      action: 'ended',
                      reason: 'host_left_broadcast',
                    }),
                    undefined,
                    { topic: LIVEKIT_DATA_TOPICS.room, payload: req.payload },
                  )
                } catch {
                  // Room may already be empty
                }
                try {
                  await deleteLiveKitRoom(event.room.name, req.payload)
                } catch {
                  // Best-effort SFU teardown
                }
                await req.payload.update({
                  collection: 'live-rooms' as any,
                  id: String(roomDoc.id),
                  data: { status: 'ended' } as any,
                  overrideAccess: true,
                  context: { internalLiveKitRead: true },
                })
                await writeLiveAuditLog({
                  payload: req.payload,
                  eventType: 'session_ended',
                  roomId: roomDoc.id,
                  metadata: {
                    livekitRoomName: event.room.name,
                    event: eventName,
                    reason: 'host_left_broadcast',
                  },
                })
              }
            } catch (endErr) {
              console.warn('[@bunyaan/payload-livekit] host-leave broadcast teardown warning:', endErr)
            }
          }

          // ── egress_ended ─────────────────────────────────────────────────
          if (eventName === 'egress_ended' && event.egressInfo) {
            const egress = event.egressInfo
            const status =
              egress.status === EgressStatus.EGRESS_COMPLETE ? 'completed' : 'failed'
            const durationSeconds = computeEgressDurationSeconds(egress.startedAt, egress.endedAt)
            const sizeBytes = Number(egress.fileResults?.[0]?.size ?? 0)
            const fileUrl = egress.fileResults?.[0]?.filename ?? ''

            const existingRecordings = await req.payload.find({
              collection: 'live-recordings' as any,
              where: { egressId: { equals: egress.egressId } },
              limit: 1,
              depth: 0,
              overrideAccess: true,
            })

            let roomId: string | number | undefined
            if (existingRecordings.docs[0]) {
              const existing = existingRecordings.docs[0] as any
              roomId = extractRelationId(existing.room) ?? undefined
              await req.payload.update({
                collection: 'live-recordings' as any,
                id: String(existing.id),
                overrideAccess: true,
                data: {
                  status,
                  durationSeconds,
                  sizeBytes,
                  fileUrl,
                } as any,
              })
            } else if (egress.roomName) {
              const rooms = await req.payload.find({
                collection: 'live-rooms' as any,
                where: { livekitRoomName: { equals: egress.roomName } },
                limit: 1,
                depth: 0,
                overrideAccess: true,
              })
              const roomDoc = rooms.docs[0] as any
              if (roomDoc) {
                roomId = roomDoc.id
                await req.payload.create({
                  collection: 'live-recordings' as any,
                  overrideAccess: true,
                  data: {
                    room: roomDoc.id,
                    egressId: egress.egressId,
                    status,
                    durationSeconds,
                    sizeBytes,
                    fileUrl,
                    recordedAt: new Date().toISOString(),
                  } as any,
                })
              }
            }

            await writeLiveAuditLog({
              payload: req.payload,
              eventType: 'recording_stopped',
              roomId,
              metadata: { egressId: egress.egressId, status, durationSeconds },
            })
          }

          return Response.json({ received: true })
        } catch (err) {
          console.error('[@bunyaan/payload-livekit] webhook error:', err)
          return Response.json({ error: 'Internal error' }, { status: 500 })
        }
      },
    },
  ]
}
