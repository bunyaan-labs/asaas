import type { Config, Plugin } from 'payload'
import { Badges, createBadgesCollection } from './collections/badges'
import { BadgeMedia, createBadgeMediaCollection } from './collections/badgeMedia'
import { createUserActivityLogsCollection, UserActivityLogs } from './collections/userActivityLogs'
import {
  createUserBadgeProgressCollection,
  UserBadgeProgress,
} from './collections/userBadgeProgress'
import { gamificationRegisterEndpoint } from './endpoints/register'
import { gamificationUserEndpoint } from './endpoints/user'
import type { GamificationPluginOptions } from './types'
import { configureRoleChecks } from './auth/roleChecks'
import { configureGamificationOptions, defaultGamificationOptions } from './options'
import type { GamificationCustomConfig } from './utils/config'
import { gamificationAITools } from './ai/tools'

export const asaasGamificationPlugin =
  (options: GamificationPluginOptions = {}): Plugin =>
  (incomingConfig: Config): Config => {
    if (options.disabled) return incomingConfig

    // ── Validate options ────────────────────────────────────────────────────
    if (
      options.sharesCollectionSlug !== undefined &&
      (typeof options.sharesCollectionSlug !== 'string' || !options.sharesCollectionSlug.trim())
    ) {
      throw new Error(
        '[gamificationPlugin] options.sharesCollectionSlug must be a non-empty string.',
      )
    }
    if (
      options.usersCollection !== undefined &&
      (typeof options.usersCollection !== 'string' || !options.usersCollection.trim())
    ) {
      throw new Error('[gamificationPlugin] options.usersCollection must be a non-empty string.')
    }
    if (options.isAdmin !== undefined && typeof options.isAdmin !== 'function') {
      throw new Error('[gamificationPlugin] options.isAdmin must be a function.')
    }
    if (options.isEditor !== undefined && typeof options.isEditor !== 'function') {
      throw new Error('[gamificationPlugin] options.isEditor must be a function.')
    }

    // Resolve options
    const resolvedSharesSlug =
      options.sharesCollectionSlug || defaultGamificationOptions.sharesCollectionSlug
    const resolvedUsersCollection = options.usersCollection ?? 'users'

    // Keep module-level state in sync for any legacy callers
    configureGamificationOptions({ sharesCollectionSlug: resolvedSharesSlug })
    const resolvedRoleChecks = configureRoleChecks({
      isAdmin: options.isAdmin,
      isEditor: options.isEditor,
    })

    const config = { ...incomingConfig }

    // ── Store resolved config in config.custom ──────────────────────────────
    // Reading from config.custom.gamificationPlugin is safe in serverless /
    // multi-tenant environments because config is built once per deployment.
    // Use getGamificationConfigFromPayload(payload) to access this at runtime.
    const pluginCustomConfig: GamificationCustomConfig = {
      options: { sharesCollectionSlug: resolvedSharesSlug },
      usersCollection: resolvedUsersCollection,
      roleChecks: resolvedRoleChecks,
    }

    config.custom = {
      ...config.custom,
      // Legacy key — kept for backward compat with shareContent.action.ts
      gamificationPluginOptions: {
        ...(config.custom?.gamificationPluginOptions || {}),
        sharesCollectionSlug: resolvedSharesSlug,
      },
      // New canonical key — use getGamificationConfigFromPayload() to read
      gamificationPlugin: pluginCustomConfig,
    }

    if (!config.collections) config.collections = []
    if (!config.endpoints) config.endpoints = []

    // Build collection instances with the resolved users collection slug
    const resolvedBadges = createBadgesCollection(options.targetCollections)
    const resolvedUserActivityLogs = createUserActivityLogsCollection(resolvedUsersCollection)
    const resolvedUserBadgeProgress = createUserBadgeProgressCollection(resolvedUsersCollection)
    const resolvedBadgeMedia = createBadgeMediaCollection(resolvedUsersCollection)

    // Inject Collections
    if (options.collections?.badges !== false) {
      if (!config.collections.some((c) => c.slug === resolvedBadges.slug)) {
        config.collections.push(resolvedBadges)
      }
    }
    if (options.collections?.badgeMedia !== false) {
      if (!config.collections.some((c) => c.slug === resolvedBadgeMedia.slug)) {
        config.collections.push(resolvedBadgeMedia)
      }
    }
    if (options.collections?.userActivityLogs !== false) {
      if (!config.collections.some((c) => c.slug === resolvedUserActivityLogs.slug)) {
        config.collections.push(resolvedUserActivityLogs)
      }
    }
    if (options.collections?.userBadgeProgress !== false) {
      if (!config.collections.some((c) => c.slug === resolvedUserBadgeProgress.slug)) {
        config.collections.push(resolvedUserBadgeProgress)
      }
    }

    // Inject Endpoints
    const endpointsToInject = [
      options.endpoints?.register !== false ? gamificationRegisterEndpoint : null,
      options.endpoints?.user !== false ? gamificationUserEndpoint : null,
    ].filter(Boolean)

    for (const ep of endpointsToInject) {
      if (ep && !config.endpoints.some((e) => e.path === ep.path && e.method === ep.method)) {
        config.endpoints.push(ep)
      }
    }

    if ((options as any)?.ai !== false) {
      config.custom = {
        ...config.custom,
        aiTools: [...((config.custom as any)?.aiTools ?? []), ...gamificationAITools],
      }
    }

    return config
  }

export default asaasGamificationPlugin

// ── Re-exports ───────────────────────────────────────────────────────────────
export { Badges, createBadgesCollection } from './collections/badges'
export { BadgeMedia, createBadgeMediaCollection } from './collections/badgeMedia'
export { UserActivityLogs, createUserActivityLogsCollection } from './collections/userActivityLogs'
export {
  UserBadgeProgress,
  createUserBadgeProgressCollection,
} from './collections/userBadgeProgress'
export { gamificationRegisterEndpoint } from './endpoints/register'
export { gamificationUserEndpoint } from './endpoints/user'
export { GamificationEngine } from './GamificationEngine'

export { activityKeys, gamificationActivityOptions, type ActivityKey } from './activityKeys'
export { dispatch } from './dispatch'
export { useActivityListener } from './UseActivityListener'
export { useButtonClickListener, useDailyLoginListener, useShareContentListener } from './listeners'
export { default as GamificationProgress } from './components/GamificationProgress'
export { BadgeIcon } from './components/BadgeIcon'
export {
  registerGamificationActivityAction,
  handleDailyLoginActivityAction,
  handleShareContentActivityAction,
} from './actions'
export * from './types'
export type {
  BadgeProgressInfo,
  NewlyAchievedBadgeInfo,
  RegisterActivityResult,
} from './actions/types'

// ── Auth / role types ────────────────────────────────────────────────────────
export {
  configureRoleChecks,
  getRoleChecks,
  type AsaasRoleCheck,
  type AsaasRoleUser,
  type ResolvedRoleChecks,
} from './auth/roleChecks'
// ── Options / config ─────────────────────────────────────────────────────────
export type { ResolvedGamificationOptions } from './options'
export {
  configureGamificationOptions,
  getGamificationOptions,
  getSharesCollectionSlug,
  defaultGamificationOptions,
} from './options'
// Request-safe config accessors (preferred over the module-level getters above)
export {
  getGamificationConfigFromPayload,
  getRoleChecksFromPayload,
  getSharesCollectionSlugFromPayload,
  getUsersCollectionSlugFromPayload,
} from './utils/config'
export type { GamificationCustomConfig } from './utils/config'
// Server-side convenience utilities
export {
  getUserGamificationProfile,
  getOrCreateUserProfile,
  getUsersCollectionSlug,
} from './utils/server'
export type { GetUserGamificationProfileArgs, UserGamificationProfile } from './utils/server'

export const gamificationPlugin = asaasGamificationPlugin
