import type { Endpoint } from 'payload'
import { generateToken } from '../services/token.service'
import type { ParticipantRole } from '../types'

export function createTokenEndpoints(basePath: string): Endpoint[] {
  return [
    /**
     * POST /api/livekit/token
     * Body: { roomSlug, participantName, participantIdentity?, role?, metadata?, ttl? }
     * Returns: TokenResponse
     */
    {
      path: `${basePath}/token`,
      method: 'post',
      handler: async (req) => {
        try {
          const body = (await req.json?.()) as Record<string, unknown> | null ?? {}
          const { roomSlug, participantName, participantIdentity, role, metadata, ttl } = body as {
            roomSlug?: string
            participantName?: string
            participantIdentity?: string
            role?: ParticipantRole
            metadata?: Record<string, unknown>
            ttl?: number
          }

          if (!roomSlug || !participantName) {
            return Response.json(
              { error: 'roomSlug and participantName are required' },
              { status: 400 },
            )
          }

          // Resolve the actual LiveKit room name from the slug via Payload
          const rooms = await req.payload.find({
            collection: 'live-rooms',
            where: { slug: { equals: roomSlug } },
            limit: 1,
          })

          const room = rooms.docs[0]
          if (!room) {
            return Response.json({ error: `Room not found: ${roomSlug}` }, { status: 404 })
          }

          if (!room.livekitRoomName) {
            return Response.json(
              { error: 'Room has no LiveKit room name — it may not have been provisioned yet.' },
              { status: 409 },
            )
          }

          const tokenResponse = await generateToken({
            roomSlug: room.livekitRoomName as string,
            participantName: participantName as string,
            participantIdentity,
            role: role ?? 'participant',
            metadata,
            ttl,
          })

          return Response.json(tokenResponse)
        } catch (err) {
          console.error('[@bunyaan/payload-livekit] /token error:', err)
          return Response.json(
            { error: err instanceof Error ? err.message : 'Token generation failed' },
            { status: 500 },
          )
        }
      },
    },
  ]
}
