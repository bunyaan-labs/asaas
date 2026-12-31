import type { Endpoint } from 'payload'
import { resolveRuntimeLiveKitConfig } from '../config'
import { generateToken } from '../services/token.service'
import {
  authorizeRoomJoin,
  isRoomHostOrAdmin,
  resolveRequestUser,
  resolveRoomBySlugOrName,
} from '../services/authz.service'
import { markLiveRoomAsLiveIfScheduled } from '../services/room.service'
import { getRequestClientMeta, writeLiveAuditLog } from '../services/audit.service'
import type { LiveKitHealthResponse, ParticipantRole } from '../types'

export function createTokenEndpoints(basePath: string): Endpoint[] {
  return [
    /**
     * GET /api/livekit/health
     * Returns non-sensitive status and enabled capabilities for web/mobile clients.
     */
    {
      path: `${basePath}/health`,
      method: 'get',
      handler: async (req) => {
        try {
          const config = await resolveRuntimeLiveKitConfig(req.payload)
          const hasAuditLogs = Array.isArray(req.payload?.config?.collections)
            ? req.payload.config.collections.some((c) => String(c?.slug) === 'live-audit-logs')
            : false
          const configured = Boolean(config.serverUrl && config.apiKey && config.apiSecret)
          const hasEgressCreds = Boolean(config.egress.bucket && config.egress.accessKey && config.egress.secretKey)

          const body: LiveKitHealthResponse = {
            ok: true,
            enabled: config.enabled,
            configured,
            mode: config.mode,
            managedComingSoon: config.mode === 'managed' && !configured,
            serverUrl: config.serverUrl,
            capabilities: {
              recording: configured && hasEgressCreds,
              multistream: configured,
              agents: configured,
              aiSummary: Boolean(process.env.OPENAI_API_KEY),
              auditLogs: hasAuditLogs,
            },
          }
          return Response.json(body)
        } catch {
          return Response.json(
            {
              ok: false,
              enabled: false,
              configured: false,
              mode: 'self-hosted',
              managedComingSoon: false,
              serverUrl: '',
              capabilities: {
                recording: false,
                multistream: false,
                agents: false,
                aiSummary: false,
                auditLogs: false,
              },
            } satisfies LiveKitHealthResponse,
            { status: 503 },
          )
        }
      },
    },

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
          const user = await resolveRequestUser(req, config)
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
            user,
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
              userId: user?.id,
              ipAddress: clientMeta.ipAddress,
              userAgent: clientMeta.userAgent,
              metadata: { reason: authz.error, roomSlug },
            })
            return Response.json({ error: authz.error }, { status: authz.status })
          }

          const userRecord = user as { name?: string; email?: string } | null | undefined
          const resolvedName =
            (typeof participantName === 'string' && participantName.trim()) ||
            userRecord?.name ||
            userRecord?.email ||
            'Guest'

          const tokenMetadata: Record<string, unknown> = {
            ...(metadata && typeof metadata === 'object' && !Array.isArray(metadata)
              ? metadata
              : {}),
            role: authz.role,
          }

          if (room.status === 'scheduled' && isRoomHostOrAdmin(user, room, config)) {
            await markLiveRoomAsLiveIfScheduled({ payload: req.payload, room })
          }

          const tokenResponse = await generateToken({
            roomSlug: room.livekitRoomName as string,
            participantName: resolvedName,
            participantIdentity: authz.participantIdentity,
            role: authz.role,
            metadata: tokenMetadata,
            ttl,
            configOverride: config,
            restrictedToWaitingRoom: authz.inWaitingRoom,
          })

          return Response.json({
            ...tokenResponse,
            role: authz.role,
            ...(authz.previewDurationSeconds !== undefined
              ? { previewDurationSeconds: authz.previewDurationSeconds }
              : {}),
            ...(authz.inWaitingRoom ? { inWaitingRoom: true } : {}),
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

    /**
     * POST /api/livekit/audit/consent
     * Records a HIPAA/GDPR `consent_captured` audit event before joining a session.
     */
    {
      path: `${basePath}/audit/consent`,
      method: 'post',
      handler: async (req) => {
        try {
          const config = await resolveRuntimeLiveKitConfig(req.payload)
          const user = await resolveRequestUser(req, config)
          const body =
            ((await req.json?.()) as {
              roomSlug?: string
              consentVersion?: string
              metadata?: Record<string, unknown>
            } | null) ?? {}

          let roomId: string | number | undefined
          if (typeof body.roomSlug === 'string' && body.roomSlug.trim()) {
            const room = await resolveRoomBySlugOrName(req.payload, body.roomSlug.trim())
            if (room?.id !== undefined) roomId = room.id as string | number
          }

          const clientMeta = getRequestClientMeta(req)
          await writeLiveAuditLog({
            payload: req.payload,
            eventType: 'consent_captured',
            roomId,
            userId: user?.id,
            ipAddress: clientMeta.ipAddress,
            userAgent: clientMeta.userAgent,
            metadata: {
              ...(body.roomSlug ? { roomSlug: body.roomSlug } : {}),
              ...(body.consentVersion ? { consentVersion: body.consentVersion } : {}),
              ...(body.metadata && typeof body.metadata === 'object' ? body.metadata : {}),
            },
          })

          return Response.json({ recorded: true })
        } catch (err) {
          console.error('[@bunyaan/payload-livekit] /audit/consent error:', err)
          return Response.json({ error: 'Failed to record consent' }, { status: 500 })
        }
      },
    },
  ]
}
