import type { CollectionConfig } from 'payload'

/**
 * Options for creating the RealtimeLogs collection.
 */
export interface RealtimeLogsOptions {
  /**
   * Admin group label for this collection.
   * @default { en: 'Notifications', ar: 'الإشعارات' }
   */
  adminGroup?: { en: string; ar: string } | string
}

/**
 * Creates the RealtimeLogs collection config with configurable options.
 *
 * @example
 * ```ts
 * const logs = createRealtimeLogsCollection({ adminGroup: 'System' })
 * ```
 */
export function createRealtimeLogsCollection(options: RealtimeLogsOptions = {}): CollectionConfig {
  const { adminGroup = { en: 'Notifications', ar: 'الإشعارات' } } = options

  return {
    slug: 'realtime-logs',
    admin: {
      useAsTitle: 'event',
      defaultColumns: ['event', 'channel', 'userId', 'createdAt'],
      description: 'A read-only audit trail of historic WebSocket connection events and webhooks.',
      group: adminGroup,
    },
    access: {
      read: () => true,
      // Webhooks are inserted by the server, not users
      create: () => false,
      update: () => false,
      delete: () => false,
    },
    fields: [
      {
        name: 'event',
        type: 'text',
        required: true,
        admin: { readOnly: true },
      },
      {
        name: 'channel',
        type: 'text',
        required: true,
        admin: { readOnly: true },
      },
      {
        name: 'userId',
        type: 'text',
        admin: {
          readOnly: true,
          description: 'The ID of the user that triggered the event (if applicable).',
        },
      },
      {
        name: 'socketId',
        type: 'text',
        admin: { readOnly: true },
      },
      {
        name: 'rawPayload',
        type: 'json',
        admin: { readOnly: true },
      },
    ],
  }
}

// ── Legacy export for backward compatibility ─────────────────────────────────

/**
 * Default RealtimeLogs collection with the standard admin group.
 * @deprecated Use `createRealtimeLogsCollection(options)` instead
 *   to configure the admin group.
 */
export const RealtimeLogs: CollectionConfig = createRealtimeLogsCollection()
