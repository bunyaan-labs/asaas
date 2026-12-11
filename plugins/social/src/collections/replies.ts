import type { CollectionConfig, Field } from 'payload'

import type { SanitizedSocialConfig } from '../types'

import { canReadReviews } from '../access/canReadReviews'
import { isAuthenticated } from '../access/isAuthenticated'
import { isOwnerOrAdmin } from '../access/isOwnerOrAdmin'
import { enforceUser } from '../hooks/enforceUser'
import {
  createRepliesAfterChange,
  createRepliesAfterDelete,
} from '../hooks/recalculateRepliesCount'
import { stripHtml } from '../utilities/sanitizeText'

/**
 * Creates the `social-replies` collection config.
 *
 * Only created if any collection has replies enabled.
 *
 * Threading model: One level deep only — replies reference a review,
 * not other replies. A user can post multiple replies to the same review.
 */
export function createRepliesCollection(config: SanitizedSocialConfig): CollectionConfig {
  const fields: Field[] = [
    {
      name: 'user',
      type: 'relationship',
      admin: { readOnly: true },
      index: true,
      relationTo: config.usersCollectionSlug as any,
      required: true,
    },
    {
      name: 'review',
      type: 'relationship',
      admin: { readOnly: true },
      index: true,
      relationTo: config.collectionSlugs.reviews as any,
      required: true,
    },
    {
      name: 'body',
      type: 'textarea',
      required: true,
      maxLength: 2_000,
      validate: (value: string | null | undefined) => {
        if (value && value.length > 2_000) {
          return 'Reply must be 2,000 characters or less'
        }
        return true
      },
    },
  ]

  // Conditionally add the moderation status field
  if (config.reviewModeration) {
    fields.push({
      name: 'status',
      type: 'select',
      admin: {
        position: 'sidebar',
      },
      defaultValue: 'pending',
      index: true,
      options: [
        { label: 'Pending', value: 'pending' },
        { label: 'Approved', value: 'approved' },
        { label: 'Rejected', value: 'rejected' },
      ],
      access: {
        update: ({ req }) => config.isAdmin({ req }),
      },
    })
  }

  return {
    slug: config.collectionSlugs.replies,
    access: {
      create: isAuthenticated,
      delete: isOwnerOrAdmin(config),
      read: canReadReviews(config),
      update: isOwnerOrAdmin(config),
    },
    admin: {
      defaultColumns: ['user', 'review', 'body', 'createdAt'],
      group: config.adminGroup,
      useAsTitle: 'body',
    },
    fields,
    hooks: {
      afterChange: [
        createRepliesAfterChange(config),
        // Audit log: record every admin moderation action on replies
        async ({ doc, previousDoc, req, operation }) => {
          if (operation === 'update' && previousDoc?.status !== doc?.status) {
            const adminId = req.user?.id ?? 'unknown'
            req.payload.logger?.info?.({
              action: 'reply_moderation',
              adminId,
              replyId: doc.id,
              reviewId: typeof doc.review === 'object' ? (doc.review as any)?.id : doc.review,
              previousStatus: previousDoc?.status ?? null,
              newStatus: doc.status,
              msg: `[Social] Reply ${doc.id} status changed from "${previousDoc?.status}" to "${doc.status}" by admin ${adminId}`,
            })
          }
        },
      ],
      afterDelete: [createRepliesAfterDelete(config)],
      beforeChange: [
        enforceUser,
        // Strip HTML tags from reply body before persisting
        ({ data }) => {
          if (typeof data.body === 'string') data.body = stripHtml(data.body) as string
          return data
        },
      ],
    },
    indexes: [
      {
        fields: ['review', 'status'],
      },
      {
        fields: ['review', 'user'],
      },
    ],
    timestamps: true,
  }
}
