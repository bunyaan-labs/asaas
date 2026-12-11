import type { CollectionConfig, CollectionSlug } from 'payload'
import type { ResolvedAIOptions } from '../plugin/options'

/**
 * ai-suggestions collection
 *
 * Tracks dismissed/snoozed state per user per signal. Each row represents
 * the user's interaction state with a specific signal identified by its key
 * and evidence fingerprint.
 *
 * When a signal's fingerprint changes (evidence changed), dismissed state resets.
 * Snoozed signals stay hidden until snoozeUntil date passes.
 */
export function AISuggestions(options: ResolvedAIOptions): CollectionConfig {
  const isAdmin = options.isAdmin
  return {
    slug: 'ai-suggestions',
    admin: {
      group: options.admin.group,
      hidden: true, // User-facing via actions, not direct admin access
      description: 'Tracks dismissed/snoozed state for AI suggestions per user',
    },
    access: {
      // Only the system creates these records
      create: () => false,
      // Users can only read their own suggestions
      read: ({ req }) => {
        if (!req.user) return false
        if (isAdmin(req.user)) return true
        return {
          user: { equals: req.user.id },
        }
      },
      // Users can only update their own (dismiss/snooze actions)
      update: ({ req }) => {
        if (!req.user) return false
        if (isAdmin(req.user)) return true
        return {
          user: { equals: req.user.id },
        }
      },
      // Only admins can delete
      delete: ({ req }) => Boolean(req.user && isAdmin(req.user)),
    },
    fields: [
      {
        name: 'user',
        type: 'relationship',
        relationTo: options.usersCollection as CollectionSlug,
        required: true,
        index: true,
        admin: {
          description: 'The user this suggestion state belongs to',
        },
      },
      {
        name: 'signalKey',
        type: 'text',
        required: true,
        index: true,
        admin: {
          description: 'Stable signal key, e.g. "ecommerce.lowStock"',
        },
      },
      {
        name: 'fingerprint',
        type: 'text',
        required: true,
        admin: {
          description:
            'Hash of key + sorted evidence IDs + count bucket. When this changes, dismissed resets.',
        },
      },
      {
        name: 'dismissed',
        type: 'checkbox',
        defaultValue: false,
        admin: {
          description: 'User has dismissed this suggestion (hidden until fingerprint changes)',
        },
      },
      {
        name: 'snoozedUntil',
        type: 'date',
        admin: {
          description: 'If set, suggestion is hidden until this date',
          date: {
            pickerAppearance: 'dayAndTime',
          },
        },
      },
    ],
  }
}
