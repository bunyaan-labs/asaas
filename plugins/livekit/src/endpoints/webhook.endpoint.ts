import type { Endpoint } from 'payload'
import { verifyAndParseWebhook, resolveRoomStatusFromEvent } from '../services/webhook.service'

export function createWebhookEndpoint(basePath: string): Endpoint[] {
  return [
    /**
     * POST /api/livekit/webhooks
     * Receives and processes lifecycle events from LiveKit server.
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
            event = await verifyAndParseWebhook(body, authHeader)
          } catch {
            return Response.json({ error: 'Webhook verification failed' }, { status: 401 })
          }

          const eventName = event.event ?? ''

          // ── room_started / room_finished ─────────────────────────────────
          const newStatus = resolveRoomStatusFromEvent(eventName)
          if (newStatus && event.room?.name) {
            await req.payload.update({
              collection: 'live-rooms',
              where: { livekitRoomName: { equals: event.room.name } },
              data: { status: newStatus },
            })
          }

          // ── participant_joined ────────────────────────────────────────────
          if (eventName === 'participant_joined' && event.room?.name && event.participant) {
            const rooms = await req.payload.find({
              collection: 'live-rooms',
              where: { livekitRoomName: { equals: event.room.name } },
              limit: 1,
            })
            if (rooms.docs[0]) {
              await req.payload.create({
                collection: 'live-sessions',
                data: {
                  room: rooms.docs[0].id,
                  participantIdentity: event.participant.identity ?? '',
                  participantName: event.participant.name ?? '',
                  joinedAt: new Date().toISOString(),
                },
              })
            }
          }

          // ── participant_left ──────────────────────────────────────────────
          if (eventName === 'participant_left' && event.room?.name && event.participant) {
            const sessions = await req.payload.find({
              collection: 'live-sessions',
              where: {
                and: [
                  { participantIdentity: { equals: event.participant.identity } },
                  { leftAt: { exists: false } },
                ],
              },
              limit: 1,
              sort: '-joinedAt',
            })
            if (sessions.docs[0]) {
              const joinedAt = new Date(sessions.docs[0].joinedAt as string).getTime()
              const leftAt = Date.now()
              await req.payload.update({
                collection: 'live-sessions',
                id: String(sessions.docs[0].id),
                data: {
                  leftAt: new Date(leftAt).toISOString(),
                  durationSeconds: Math.round((leftAt - joinedAt) / 1000),
                },
              })
            }
          }

          // ── egress_ended ─────────────────────────────────────────────────
          if (eventName === 'egress_ended' && event.egressInfo) {
            const egress = event.egressInfo
            await req.payload.update({
              collection: 'live-recordings',
              where: { egressId: { equals: egress.egressId } },
              data: {
                status: egress.status === 3 ? 'completed' : 'failed',
                durationSeconds: Number(egress.endedAt ? (Number(egress.endedAt) - Number(egress.startedAt)) / 1_000 : 0),
                sizeBytes: Number(egress.fileResults?.[0]?.size ?? 0),
                fileUrl: egress.fileResults?.[0]?.filename ?? '',
              },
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
