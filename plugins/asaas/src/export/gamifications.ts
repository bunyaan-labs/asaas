/**
 * Asaas Gamification Subsystem
 *
 * Re-exports every public symbol from `@bunyaan/payload-gamifications` so
 * consumers can import from `@bunyaan/asaas/gamifications` without depending
 * on the plugin package directly.
 */

// ── 1. Plugin Factory ───────────────────────────────────────────────────────
export {
  gamificationPlugin,
  asaasGamificationPlugin,
  default as gamificationPluginDefault,
} from '@bunyaan/payload-gamifications'

// ── 2. Collections (static instances + configurable factories) ──────────────
export {
  Badges,
  BadgeMedia,
  UserActivityLogs,
  UserBadgeProgress,
  createUserActivityLogsCollection,
  createUserBadgeProgressCollection,
} from '@bunyaan/payload-gamifications'

// ── 3. Endpoints ─────────────────────────────────────────────────────────────
export {
  gamificationRegisterEndpoint,
  gamificationUserEndpoint,
} from '@bunyaan/payload-gamifications'

// ── 4. Engine & Activity Dispatcher ─────────────────────────────────────────
export {
  GamificationEngine,
  dispatch,
  activityKeys,
  gamificationActivityOptions,
} from '@bunyaan/payload-gamifications'

// ── 5. Server Actions ────────────────────────────────────────────────────────
export {
  registerGamificationActivityAction,
  handleDailyLoginActivityAction,
  handleShareContentActivityAction,
} from '@bunyaan/payload-gamifications'

// ── 6. Client Hooks & Components ─────────────────────────────────────────────
export {
  useActivityListener,
  useButtonClickListener,
  useDailyLoginListener,
  useShareContentListener,
  GamificationProgress,
  BadgeIcon,
} from '@bunyaan/payload-gamifications'

// ── 7. Request-safe config accessors (preferred over module-level getters) ───
export {
  getGamificationConfigFromPayload,
  getRoleChecksFromPayload,
  getSharesCollectionSlugFromPayload,
  getUsersCollectionSlugFromPayload,
} from '@bunyaan/payload-gamifications'

// ── 8. Server-side convenience utilities ─────────────────────────────────────
export {
  getUserGamificationProfile,
  getOrCreateUserProfile,
  getUsersCollectionSlug,
} from '@bunyaan/payload-gamifications'

// ── 9. Legacy / module-level config (kept for backward compat) ───────────────
export {
  configureGamificationOptions,
  getGamificationOptions,
  getSharesCollectionSlug,
  defaultGamificationOptions,
  configureRoleChecks,
  getRoleChecks,
} from '@bunyaan/payload-gamifications'

// ── 10. Types ─────────────────────────────────────────────────────────────────
export type {
  // Plugin config
  GamificationPluginOptions,
  ResolvedGamificationOptions,
  GamificationCustomConfig,
  // Data / document types
  Badge,
  BadgeMedia as BadgeMediaType,
  BadgeRule,
  UserActivityLog,
  UserBadgeProgress as UserBadgeProgressType,
  // Action result types
  BadgeProgressInfo,
  NewlyAchievedBadgeInfo,
  RegisterActivityResult,
  // Server utility types
  GetUserGamificationProfileArgs,
  UserGamificationProfile,
  // Auth / role types
  AsaasRoleCheck,
  AsaasRoleUser,
  ResolvedRoleChecks,
  // Activity keys
  ActivityKey,
} from '@bunyaan/payload-gamifications'
