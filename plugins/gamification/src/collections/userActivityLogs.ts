import { CollectionConfig, Field } from 'payload'
import { randomUUID } from 'crypto'
import { onlyAdmin, adminOrEditor } from '../auth/roleChecks'
import { gamificationActivityOptions } from '../activityKeys'
import { userActivityLogsLocales } from './userActivityLogs.locales'
import { validateNumberBounds } from '../utils/validators'
import { startOfUTCDay } from '../utils/dates'

// ─────────────────────────────────────────────────────────────────────────────
// Deduplication key
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Generates a deduplication key for a log entry.
 *
 * - `daily_login`   → `daily_login:<userId>:<UTC-date>` — one per user per UTC day
 * - `share_content` → `share_content:<userId>:<url>` — one per user per URL
 * - Everything else → `<activityKey>:<userId>:<uuid>` — always unique (no dedup)
 *
 * The key is enforced as unique by a MongoDB index on `dedupeKey`, providing
 * atomic deduplication even under concurrent requests (issues #6 & #7).
 *
 * ⚠️  Migration note for existing installs: existing records lack `dedupeKey`
 * and will conflict with the unique index on startup. Run this once before
 * deploying to a database that already has activity-log data:
 *
 *   db['user-activity-logs'].updateMany(
 *     { dedupeKey: { $exists: false } },
 *     [{ $set: { dedupeKey: { $concat: ['$activityKey', ':legacy:', { $toString: '$_id' }] } } }]
 *   )
 */
function generateDedupeKey(
  activityKey: string,
  userId: string | null | undefined,
  metadata?: Record<string, unknown> | null,
): string {
  const uid = userId ? String(userId) : 'anon'

  if (activityKey === 'daily_login') {
    const utcDate = startOfUTCDay(new Date()).toISOString().slice(0, 10) // YYYY-MM-DD
    return `daily_login:${uid}:${utcDate}`
  }

  if (activityKey === 'share_content' && metadata?.url) {
    const url = String(metadata.url).slice(0, 400)
    return `share_content:${uid}:${url}`
  }

  if (activityKey === 'order_placed' && metadata?.orderId) {
    return `order_placed:${uid}:${String(metadata.orderId).slice(0, 128)}`
  }

  if (activityKey === 'total_purchases' && metadata?.orderId) {
    return `total_purchases:${uid}:${String(metadata.orderId).slice(0, 128)}`
  }

  if (activityKey === 'product_purchased' && metadata?.orderId && metadata?.productId) {
    return `product_purchased:${uid}:${String(metadata.orderId).slice(0, 128)}:${String(metadata.productId).slice(0, 128)}`
  }

  if (activityKey === 'service_booked' && metadata?.reservationId) {
    return `service_booked:${uid}:${String(metadata.reservationId).slice(0, 128)}`
  }

  // Non-deduplicated activities get a UUID so the unique index never blocks them
  return `${activityKey}:${uid}:${randomUUID()}`
}

// ─────────────────────────────────────────────────────────────────────────────
// Field factory (issue #12 fix — single source of truth for field definitions)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns the fields array for `user-activity-logs`, parameterised by the
 * users-collection slug. The only difference between instances is the
 * `relationTo` value on the `user` relationship field.
 */
export function createUserActivityLogsFields(usersCollection = 'users'): Field[] {
  return [
    {
      name: 'user',
      type: 'relationship',
      relationTo: usersCollection as any,
      required: true,
      index: true,
      label: userActivityLogsLocales.labelUser,
    },
    {
      name: 'activityKey',
      type: 'select',
      required: true,
      index: true,
      label: userActivityLogsLocales.labelActivityKey,
      options: gamificationActivityOptions,
    },
    {
      name: 'value',
      type: 'number',
      min: 1,
      max: 10000000,
      validate: validateNumberBounds(1, 10000000, 'Activity Value'),
      required: true,
      label: userActivityLogsLocales.labelValue,
    },
    {
      name: 'metadata',
      type: 'json',
      label: userActivityLogsLocales.labelMetadata,
    },
    {
      name: 'dedupeKey',
      type: 'text',
      admin: {
        readOnly: true,
        description: 'Auto-generated deduplication key. Never edit manually.',
      },
      label: 'Dedupe Key',
    },
  ]
}

/**
 * Static field export using the default `'users'` relationship.
 * Derived from the factory so it stays in sync automatically (issue #12).
 */
export const userActivityLogsFields: Field[] = createUserActivityLogsFields()

// ─────────────────────────────────────────────────────────────────────────────
// Collection factory
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Creates the `user-activity-logs` collection with a configurable user relationship.
 *
 * @param usersCollection - Slug of the collection that holds user documents.
 *   Defaults to `'users'`.
 */
export function createUserActivityLogsCollection(usersCollection = 'users'): CollectionConfig {
  return {
    slug: 'user-activity-logs',
    labels: {
      singular: userActivityLogsLocales.singularUserActivityLog,
      plural: userActivityLogsLocales.pluralUserActivityLogs,
    },
    admin: {
      group: userActivityLogsLocales.groupGamification,
      defaultColumns: ['user', 'activityKey', 'value', 'createdAt'],
    },
    access: {
      create: onlyAdmin,
      read: adminOrEditor,
      update: () => false, // Immutable log
      delete: onlyAdmin,
    },
    hooks: {
      beforeChange: [
        ({ data, operation }) => {
          // Only generate dedupeKey on creation; logs are immutable after that
          if (operation !== 'create') return data

          const userId = typeof data.user === 'object' ? (data.user as any)?.id : data.user
          const metadata = data.metadata as Record<string, unknown> | null | undefined

          data.dedupeKey = generateDedupeKey(
            String(data.activityKey ?? ''),
            userId ? String(userId) : null,
            metadata,
          )

          return data
        },
      ],
    },
    // Single source: fields come from createUserActivityLogsFields (issue #12)
    fields: createUserActivityLogsFields(usersCollection),
    // Compound indexes for query performance (issue #9) and deduplication (issues #6, #7):
    //   [user, activityKey, createdAt] — covers the common updateProgress query
    //   [activityKey, createdAt]       — covers top_rank queries across all users
    //   [dedupeKey] unique             — atomically prevents duplicate daily_login/share_content
    indexes: [
      { fields: ['user', 'activityKey', 'createdAt'] },
      { fields: ['activityKey', 'createdAt'] },
      { fields: ['dedupeKey'], unique: true },
    ],
  }
}

/** Static export using the default `'users'` relationship — kept for backward compatibility. */
export const UserActivityLogs: CollectionConfig = createUserActivityLogsCollection()
