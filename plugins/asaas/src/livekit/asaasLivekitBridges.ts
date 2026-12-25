import type { Config } from 'payload'
import type { LiveKitPluginOptions } from '@bunyaan/payload-livekit'
import { getRoleChecks } from '../auth/roleChecks'

export interface AsaasLiveKitBridgeOptions {
  /**
   * Automatically create a private `live-rooms` call document when a
   * reservation transitions to `'confirmed'`.
   * @default true
   */
  autoCreateReservationRooms?: boolean
}

function extractId(val: unknown): string | undefined {
  if (!val) return undefined
  if (typeof val === 'string' || typeof val === 'number') return String(val)
  if (typeof val === 'object' && 'id' in (val as Record<string, unknown>)) {
    const id = (val as Record<string, unknown>).id
    return id !== undefined && id !== null ? String(id) : undefined
  }
  return undefined
}

/**
 * Builds default `@bunyaan/payload-livekit` options wired into Asaas roles,
 * Realtime incoming-call alerts, and Gamification session-attendance XP.
 *
 * All ecosystem hooks use lazy dynamic imports and non-blocking try/catch so
 * missing or disabled subsystems never fail startup or call/webhook flows.
 */
export function buildAsaasLiveKitDefaults(): LiveKitPluginOptions {
  const { isAdmin, isEditor } = getRoleChecks()

  return {
    isAdmin: (user) => Boolean(isAdmin(user as any)),
    isEditor: (user) => Boolean(isEditor(user as any) || isAdmin(user as any)),
    enableRestApi: { basePath: '/livekit' },
    hooks: {
      onCallInitiated: async ({
        payload,
        callId,
        roomSlug,
        callerUserId,
        callerName,
        calleeUserId,
        callType,
      }) => {
        if (!payload || !calleeUserId) return
        try {
          const realtimeMod: any = await import('@bunyaan/payload-realtime/dispatcher/notify')
          if (typeof realtimeMod?.notify !== 'function') return

          await realtimeMod.notify({
            event: 'LIVEKIT_INCOMING_CALL',
            payload,
            channels: ['realtime', 'alert'],
            recipients: { userIds: [calleeUserId] },
            data: {
              callId,
              roomSlug,
              callerUserId,
              callerName,
              callType,
            },
            alert: {
              title: callType === 'video' ? 'Incoming video call' : 'Incoming voice call',
              description: `${callerName} is calling you`,
              alertType: 'livekit_call',
              url: `/calls?room=${encodeURIComponent(roomSlug)}`,
              priority: 'high',
            },
          })
        } catch {
          // Non-blocking: realtime plugin may be disabled or unconfigured
        }
      },
      onSessionEnded: async ({
        payload,
        roomId,
        livekitRoomName,
        userId,
        durationSeconds,
      }) => {
        if (!payload || !userId || durationSeconds < 30) return
        try {
          const gamificationMod: any = await import('@bunyaan/payload-gamifications')
          const Engine = gamificationMod?.GamificationEngine
          if (!Engine || typeof Engine.registerEvent !== 'function') return

          await Engine.registerEvent({
            userId,
            activityKey: 'live_session_attended',
            value: 1,
            metadata: {
              roomId: roomId !== undefined ? String(roomId) : null,
              livekitRoomName,
              durationSeconds,
            },
            payload,
          })
        } catch {
          // Non-blocking: gamification plugin may be disabled or unconfigured
        }
      },
      onSuperChatSent: async ({
        payload,
        roomId,
        livekitRoomName,
        userId,
        amount,
        currency,
        superChatId,
      }) => {
        if (!payload || !userId || !Number.isFinite(amount) || amount <= 0) return
        try {
          const gamificationMod: any = await import('@bunyaan/payload-gamifications')
          const Engine = gamificationMod?.GamificationEngine
          if (!Engine || typeof Engine.registerEvent !== 'function') return

          await Engine.registerEvent({
            userId,
            activityKey: 'live_super_chat',
            value: amount,
            metadata: {
              roomId: roomId !== undefined ? String(roomId) : null,
              livekitRoomName,
              currency,
              superChatId,
            },
            payload,
          })
        } catch {
          // Non-blocking: gamification plugin may be disabled or unconfigured
        }
      },
    },
  }
}

/**
 * Attaches an idempotent `reservations` `afterChange` hook that provisions a
 * private `live-rooms` call document whenever a reservation transitions to
 * `'confirmed'`.
 */
export function attachAsaasLiveKitHooks(
  config: Config,
  options: AsaasLiveKitBridgeOptions = {},
): Config {
  if (options.autoCreateReservationRooms === false) return config

  const reservationsCol = config.collections?.find((c) => c.slug === 'reservations')
  if (!reservationsCol) return config

  if (!reservationsCol.hooks) reservationsCol.hooks = {}

  const autoRoomHook = async ({ doc, previousDoc, req }: any) => {
    if (!doc || !req?.payload) return doc

    const transitionedToConfirmed =
      doc.status === 'confirmed' && previousDoc?.status !== 'confirmed'
    if (!transitionedToConfirmed) return doc

    try {
      const existing = await req.payload.find({
        collection: 'live-rooms',
        where: {
          'integration.reservation': { equals: doc.id },
        },
        limit: 1,
        overrideAccess: true,
        depth: 0,
      })

      if ((existing?.totalDocs ?? 0) > 0) return doc

      const customerId = extractId(doc.customer)
      const resourceOwnerId = extractId(doc.resource?.user ?? doc.staff ?? doc.assignedTo)
      const hostId = resourceOwnerId ?? customerId
      if (!hostId) return doc

      const presenters =
        resourceOwnerId && customerId && resourceOwnerId !== customerId ? [customerId] : []

      const rawId = String(doc.id).toLowerCase().replace(/[^a-z0-9-]+/g, '-')

      await req.payload.create({
        collection: 'live-rooms',
        overrideAccess: true,
        data: {
          title: `Session #${doc.id}`,
          slug: `reservation-${rawId}`,
          roomType: 'call',
          status: 'scheduled',
          access: 'members_only',
          host: hostId,
          ...(presenters.length > 0 ? { presenters } : {}),
          integration: {
            reservation: doc.id,
          },
        },
      })
    } catch {
      // Non-blocking: never fail reservation confirmation if room provisioning fails
    }

    return doc
  }

  reservationsCol.hooks.afterChange = [
    ...(reservationsCol.hooks.afterChange ?? []),
    autoRoomHook,
  ]

  return config
}
