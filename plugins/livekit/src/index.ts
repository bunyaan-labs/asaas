import type { Config, Plugin } from 'payload'
import type { LiveKitPluginOptions } from './types'
import { resolveConfig, setResolvedConfig } from './config'
import { createLiveRoomsCollection } from './collections/LiveRooms'
import { createLiveRecordingsCollection } from './collections/LiveRecordings'
import { createLiveSessionsCollection } from './collections/LiveSessions'
import { createLiveAuditLogsCollection, LiveAuditLogs } from './collections/LiveAuditLogs'
import { LiveKitSettings } from './globals/LiveKitSettings'
import { createTokenEndpoints } from './endpoints/token.endpoint'
import { createRoomEndpoints } from './endpoints/room.endpoint'
import { createCallEndpoints } from './endpoints/call.endpoint'
import { createWebhookEndpoint } from './endpoints/webhook.endpoint'
import { liveRoomBlock } from './blocks/liveRoomBlock'

/**
 * livekitPlugin — Payload CMS plugin for LiveKit WebRTC
 *
 * Provides multi-party video conferencing, live streaming, 1:1 calls,
 * audio rooms, cloud recording, RTMP multistreaming, and live shopping.
 *
 * @example
 * ```typescript
 * import { buildConfig } from 'payload'
 * import { livekitPlugin } from '@bunyaan/payload-livekit'
 *
 * export default buildConfig({
 *   plugins: [
 *     livekitPlugin({
 *       serverUrl: process.env.LIVEKIT_URL,
 *       apiKey: process.env.LIVEKIT_API_KEY,
 *       apiSecret: process.env.LIVEKIT_API_SECRET,
 *       webhookSecret: process.env.LIVEKIT_WEBHOOK_SECRET,
 *     }),
 *   ],
 * })
 * ```
 */
export const livekitPlugin =
  (options: LiveKitPluginOptions = {}): Plugin =>
  (incomingConfig: Config): Config => {
    if (options.disabled) return incomingConfig

    const resolved = resolveConfig(options)
    setResolvedConfig(resolved)

    const config = { ...incomingConfig }
    if (!config.collections) config.collections = []
    if (!config.globals) config.globals = []
    if (!config.endpoints) config.endpoints = []

    // ── Collections ────────────────────────────────────────────────────────
    if (options.collections?.liveRooms !== false) {
      let col = createLiveRoomsCollection({ adminGroup: resolved.adminGroup })
      if (typeof options.collections?.liveRooms === 'object') {
        col = {
          ...col,
          ...options.collections.liveRooms,
          fields: [...col.fields, ...(options.collections.liveRooms.fields ?? [])],
        }
      }
      if (!config.collections.some((c) => c.slug === col.slug)) config.collections.push(col)
    }

    if (options.collections?.liveRecordings !== false) {
      let col = createLiveRecordingsCollection(resolved.adminGroup)
      if (typeof options.collections?.liveRecordings === 'object') {
        col = { ...col, ...options.collections.liveRecordings }
      }
      if (!config.collections.some((c) => c.slug === col.slug)) config.collections.push(col)
    }

    if (options.collections?.liveSessions !== false) {
      let col = createLiveSessionsCollection(resolved.adminGroup)
      if (typeof options.collections?.liveSessions === 'object') {
        col = { ...col, ...options.collections.liveSessions }
      }
      if (!config.collections.some((c) => c.slug === col.slug)) config.collections.push(col)
    }

    // ── Audit logs (optional, enable explicitly) ───────────────────────────
    if (
      typeof options.collections?.liveAuditLogs === 'object'
    ) {
      let col = createLiveAuditLogsCollection(resolved.adminGroup)
      if (typeof options.collections.liveAuditLogs === 'object') {
        col = { ...col, ...options.collections.liveAuditLogs }
      }
      if (!config.collections.some((c) => c.slug === col.slug)) config.collections.push(col)
    }

    // ── Globals ────────────────────────────────────────────────────────────
    if (options.globals?.liveKitSettings !== false) {
      if (!config.globals.some((g) => g.slug === LiveKitSettings.slug)) {
        config.globals.push(LiveKitSettings)
      }
    }

    // ── Endpoints ──────────────────────────────────────────────────────────
    if (resolved.enableRestApi) {
      const base = resolved.restApiBasePath
      config.endpoints.push(
        ...createTokenEndpoints(base),
        ...createRoomEndpoints(base),
        ...createCallEndpoints(base),
        ...createWebhookEndpoint(base),
      )
    }

    return config
  }

export default livekitPlugin

// ── Core re-exports ───────────────────────────────────────────────────────────
export * from './types'
export { resolveConfig, getResolvedConfig, isConfigured } from './config'
export type { ResolvedLiveKitConfig } from './config'

// Collections & Globals
export { LiveRooms, createLiveRoomsCollection } from './collections/LiveRooms'
export { LiveRecordings, createLiveRecordingsCollection } from './collections/LiveRecordings'
export { LiveSessions, createLiveSessionsCollection } from './collections/LiveSessions'
export { LiveAuditLogs, createLiveAuditLogsCollection } from './collections/LiveAuditLogs'
export { LiveKitSettings } from './globals/LiveKitSettings'

// Block schema (CMS-side only)
export { liveRoomBlock } from './blocks/liveRoomBlock'
