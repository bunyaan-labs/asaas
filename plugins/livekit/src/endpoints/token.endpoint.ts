import type { Endpoint } from 'payload'
import { resolveRuntimeLiveKitConfig } from '../config'
import { generateToken } from '../services/token.service'
import { authorizeRoomJoin, resolveRoomBySlugOrName } from '../services/authz.service'
import { getRequestClientMeta, writeLiveAuditLog } from '../services/audit.service'
import type { ParticipantRole } from '../types'

export function createTokenEndpoints(basePath: string): Endpoint[] {
  return [
    /**
     * POST /api/livekit/token
     * Body: { roomSlug, participantName?, password?, role?, metadata?, ttl? }
     * Role and participantIdentity are enforced authoritatively server-side.
     */
    {
      path: `${basePath}/token`,
      method: 'post',
      handler: async (req) => {
        try {
          const body = ((await req.json?.()) as Record<string, unknown> | null) ?? {}
          const { roomSlug, participantName, password, role, metadata, ttl } = body as {
            roomSlug?: string
            participantName?: string
            password?: string
            role?: ParticipantRole
            metadata?: Record<string, unknown>
            ttl?: number
          }

          if (!roomSlug || typeof roomSlug !== 'string') {
            return Response.json({ error: 'roomSlug is required' }, { status: 400 })
          }

          const config = await resolveRuntimeLiveKitConfig(req.payload)
          const room = await resolveRoomBySlugOrName(req.payload, roomSlug, {
            internalRead: true,
          })

          if (!room) {
            return Response.json({ error: `Room not found: ${roomSlug}` }, { status: 404 })
          }

          if (!room.livekitRoomName) {
            return Response.json(
              { error: 'Room has no LiveKit room name — it may not have been provisioned yet.' },
              { status: 409 },
            )
          }

          const authz = await authorizeRoomJoin({
            payload: req.payload,
            user: req.user as any,
            room,
            password,
            requestedRole: role,
            config,
          })

          if (!authz.ok) {
            const clientMeta = getRequestClientMeta(req)
            await writeLiveAuditLog({
              payload: req.payload,
              eventType: 'access_denied',
              roomId: room.id as string | number,
              userId: req.user?.id,
              ipAddress: clientMeta.ipAddress,
              userAgent: clientMeta.userAgent,
              metadata: { reason: authz.error, roomSlug },
            })
            return Response.json({ error: authz.error }, { status: authz.status })
          }

          const userRecord = req.user as { name?: string; email?: string } | null | undefined
          const resolvedName =
            (typeof participantName === 'string' && participantName.trim()) ||
            userRecord?.name ||
            userRecord?.email ||
            'Guest'

          const tokenResponse = await generateToken({
            roomSlug: room.livekitRoomName as string,
            participantName: resolvedName,
            participantIdentity: authz.participantIdentity,
            role: authz.role,
            metadata,
            ttl,
            configOverride: config,
          })

          return Response.json({
            ...tokenResponse,
            ...(authz.previewDurationSeconds !== undefined
              ? { previewDurationSeconds: authz.previewDurationSeconds }
              : {}),
          })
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
