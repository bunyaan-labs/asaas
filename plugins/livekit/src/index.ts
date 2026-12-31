import type { Config, Plugin } from 'payload'
import type { LiveKitPluginOptions } from './types'
import { LIVEKIT_CUSTOM_CONFIG_KEY, resolveConfig, setResolvedConfig } from './config'
import { createLiveRoomsCollection } from './collections/LiveRooms'
import { createLiveRecordingsCollection } from './collections/LiveRecordings'
import { createLiveSessionsCollection } from './collections/LiveSessions'
import { createLiveAuditLogsCollection, LiveAuditLogs } from './collections/LiveAuditLogs'
import { createLiveKitSettingsGlobal, LiveKitSettings } from './globals/LiveKitSettings'
import { createTokenEndpoints } from './endpoints/token.endpoint'
import { createRoomEndpoints } from './endpoints/room.endpoint'
import { createCallEndpoints } from './endpoints/call.endpoint'
import { createEgressEndpoints } from './endpoints/egress.endpoint'
import { createMediaEndpoints } from './endpoints/media.endpoint'
import { createWebhookEndpoint } from './endpoints/webhook.endpoint'

/**
 * livekitPlugin — Payload CMS plugin for LiveKit WebRTC
 *
 * Provides multi-party video conferencing, live streaming, 1:1 calls,
 * audio rooms, cloud recording, RTMP multistreaming, and live shopping.
 */
export const livekitPlugin =
  (options: LiveKitPluginOptions = {}): Plugin =>
  (incomingConfig: Config): Config => {
    if (options.disabled || options.enabled === false) return incomingConfig

    const usersCollection =
      options.usersCollection?.trim() ||
      (typeof incomingConfig.admin?.user === 'string' && incomingConfig.admin.user.trim()) ||
      'users'

    const resolved = resolveConfig({
      ...options,
      usersCollection,
    })
    setResolvedConfig(resolved)

    const config = { ...incomingConfig }
    config.custom = {
      ...(config.custom ?? {}),
      [LIVEKIT_CUSTOM_CONFIG_KEY]: resolved,
    }
    if (!config.collections) config.collections = []
    if (!config.globals) config.globals = []
    if (!config.endpoints) config.endpoints = []

    const hasReservationsCollection = config.collections.some((c) => c.slug === 'reservations')
    const hasProductsCollection = config.collections.some((c) => c.slug === 'products')

    const applyHidden = <T extends { admin?: Record<string, any> }>(entity: T): T =>
      options.hidden
        ? { ...entity, admin: { ...(entity.admin ?? {}), hidden: true } }
        : entity

    // ── Collections ────────────────────────────────────────────────────────
    if (options.collections?.liveRooms !== false) {
      let col = createLiveRoomsCollection({
        adminGroup: resolved.adminGroup,
        usersCollection: resolved.usersCollection,
        allowedRoleOptions: resolved.allowedRoleOptions,
        isAdmin: resolved.isAdmin,
        isEditor: resolved.isEditor,
        hasReservationsCollection,
        hasProductsCollection,
      })
      if (typeof options.collections?.liveRooms === 'object') {
        col = {
          ...col,
          ...options.collections.liveRooms,
          fields: [...col.fields, ...(options.collections.liveRooms.fields ?? [])],
        }
      }
      col = applyHidden(col)
      if (!config.collections.some((c) => c.slug === col.slug)) config.collections.push(col)
    }

    if (options.collections?.liveRecordings !== false) {
      let col = createLiveRecordingsCollection({
        adminGroup: resolved.adminGroup,
        isAdmin: resolved.isAdmin,
        isEditor: resolved.isEditor,
      })
      if (typeof options.collections?.liveRecordings === 'object') {
        col = { ...col, ...options.collections.liveRecordings }
      }
      col = applyHidden(col)
      if (!config.collections.some((c) => c.slug === col.slug)) config.collections.push(col)
    }

    if (options.collections?.liveSessions !== false) {
      let col = createLiveSessionsCollection({
        adminGroup: resolved.adminGroup,
        usersCollection: resolved.usersCollection,
        isAdmin: resolved.isAdmin,
      })
      if (typeof options.collections?.liveSessions === 'object') {
        col = { ...col, ...options.collections.liveSessions }
      }
      col = applyHidden(col)
      if (!config.collections.some((c) => c.slug === col.slug)) config.collections.push(col)
    }

    // ── Audit logs (optional, enable explicitly) ───────────────────────────
    if (typeof options.collections?.liveAuditLogs === 'object') {
      let col = createLiveAuditLogsCollection({
        adminGroup: resolved.adminGroup,
        usersCollection: resolved.usersCollection,
        isAdmin: resolved.isAdmin,
      })
      col = applyHidden({ ...col, ...options.collections.liveAuditLogs })
      if (!config.collections.some((c) => c.slug === col.slug)) config.collections.push(col)
    }

    // ── Globals ────────────────────────────────────────────────────────────
    if (options.globals?.liveKitSettings !== false) {
      let settingsGlobal = createLiveKitSettingsGlobal({
        adminGroup: resolved.adminGroup,
        isAdmin: resolved.isAdmin,
      })
      if (typeof options.globals?.liveKitSettings === 'object') {
        settingsGlobal = {
          ...settingsGlobal,
          ...options.globals.liveKitSettings,
          admin: {
            ...(settingsGlobal.admin ?? {}),
            ...(options.globals.liveKitSettings.admin ?? {}),
          },
        }
      }
      settingsGlobal = applyHidden(settingsGlobal)
      if (!config.globals.some((g) => g.slug === settingsGlobal.slug)) {
        config.globals.push(settingsGlobal)
      }
    }

    // ── Endpoints ──────────────────────────────────────────────────────────
    if (resolved.enableRestApi) {
      const base = resolved.restApiBasePath
      config.endpoints.push(
        ...createTokenEndpoints(base),
        ...createRoomEndpoints(base),
        ...createCallEndpoints(base),
        ...createEgressEndpoints(base),
        ...createMediaEndpoints(base),
        ...createWebhookEndpoint(base),
      )
    }

    return config
  }

export default livekitPlugin

// ── Core re-exports ───────────────────────────────────────────────────────────
export * from './types'
export {
  LIVEKIT_CUSTOM_CONFIG_KEY,
  resolveConfig,
  resolveRuntimeLiveKitConfig,
  getResolvedConfig,
  getLiveKitNotConfiguredMessage,
  assertLiveKitCredentials,
  isConfigured,
  defaultIsAdmin,
  defaultIsEditor,
} from './config'
export type { ResolvedLiveKitConfig } from './config'

export {
  LIVEKIT_MANAGED_PORTAL_URL,
  LIVEKIT_MANAGED_EARLY_ACCESS_URL,
} from './constants/managedPublic'

// Collections & Globals
export { LiveRooms, createLiveRoomsCollection } from './collections/LiveRooms'
export { LiveRecordings, createLiveRecordingsCollection } from './collections/LiveRecordings'
export { LiveSessions, createLiveSessionsCollection } from './collections/LiveSessions'
export { LiveAuditLogs, createLiveAuditLogsCollection } from './collections/LiveAuditLogs'
export { LiveKitSettings, createLiveKitSettingsGlobal } from './globals/LiveKitSettings'

// Block schema (CMS-side only)
export { liveRoomBlock } from './blocks/liveRoomBlock'
