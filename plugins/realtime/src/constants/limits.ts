/**
 * Centralized constants for the realtime plugin to eliminate magic numbers.
 * @module constants/limits
 */

/** Maximum payload size in bytes for Soketi/Pusher WebSocket events (10KB limit, with margin) */
export const REALTIME_PAYLOAD_MAX_BYTES = 8500

/** Maximum subscriptions to fetch per batch query for push notifications */
export const SUBSCRIPTION_BATCH_SIZE = 500

/** Web push notification TTL in seconds (1 day = 86400 seconds) */
export const PUSH_TTL_SECONDS = 86400

/** Maximum items in sanitized arrays to prevent payload bloat */
export const SANITIZE_MAX_ARRAY_ITEMS = 100

/** Maximum recursion depth for data sanitization to prevent stack overflow */
export const SANITIZE_MAX_DEPTH = 6

/** Default alerts fetch limit for getUserAlerts() */
export const ALERTS_DEFAULT_LIMIT = 20

/** Paginated alerts page size for getUserAlertsPaginated() */
export const ALERTS_PAGE_SIZE = 8

/** Maximum alerts to resolve in a single batch operation */
export const ALERTS_RESOLVE_BATCH_SIZE = 100

/** Maximum alerts to mark as read in a single batch operation */
export const ALERTS_MARK_READ_BATCH_SIZE = 500

/** Maximum admin users to fetch per page when resolving admin recipients */
export const ADMIN_USERS_PAGE_SIZE = 500

/** Maximum notification preferences to fetch in a single query */
export const NOTIFICATION_PREFERENCES_LIMIT = 1000
