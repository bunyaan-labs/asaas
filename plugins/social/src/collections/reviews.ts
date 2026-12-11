import type { CollectionBeforeChangeHook, CollectionConfig, Field } from 'payload'

import type { SanitizedReviewMediaConfig, SanitizedSocialConfig } from '../types'

import { canReadReviews } from '../access/canReadReviews'
import { isAuthenticated } from '../access/isAuthenticated'
import { isOwnerOrAdmin } from '../access/isOwnerOrAdmin'
import { createEnforceUniqueness } from '../hooks/enforceUniqueness'
import { enforceUser } from '../hooks/enforceUser'
import {
  createRecalculateAfterChange,
  createRecalculateAfterDelete,
} from '../hooks/recalculateAggregates'
import { createValidateReviewMedia } from '../hooks/validateReviewMedia'
import { createValidateScore } from '../hooks/validateScore'
import { createValidateTarget } from '../hooks/validateTarget'
import { stripHtml } from '../utilities/sanitizeText'

/**
 * Builds the conditional `media` array field for reviews.
 *
 * Only added when reviewMedia config has been successfully validated.
 */
function buildMediaField(mediaConfig: SanitizedReviewMediaConfig): Field {
  return {
    name: 'media',
    type: 'array',
    admin: { initCollapsed: true },
    fields: [
      {
        name: 'file',
        type: 'upload',
        relationTo: mediaConfig.uploadCollection as any,
        required: true,
      },
    ],
    labels: { plural: 'Files', singular: 'File' },
    maxRows: mediaConfig.maxFiles,
  }
}

/**
 * Creates the `social-reviews` collection config.
 *
 * Fields:
 * - user: relationship → users collection
 * - targetCollection: text
 * - targetDoc: text
 * - title: text (optional)
 * - body: textarea (required)
 * - score: number (validated against rating config)
 * - media: array (conditional — only if reviewMedia is valid)
 * - status: select (conditional — only if reviewModeration is enabled)
 * - repliesCount: number (cached count of replies)
 */
export function createReviewsCollection(config: SanitizedSocialConfig): CollectionConfig {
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
      name: 'targetCollection',
      type: 'text',
      admin: { readOnly: true },
      index: true,
      required: true,
    },
    {
      name: 'targetDoc',
      type: 'text',
      admin: { readOnly: true },
      index: true,
      required: true,
    },
    {
      name: 'title',
      type: 'text',
      maxLength: 200,
    },
    {
      name: 'body',
      type: 'textarea',
      maxLength: 10_000,
      validate: (value: string | null | undefined) => {
        if (value && value.length > 10_000) {
          return 'Review body must be 10,000 characters or less'
        }
        return true
      },
    },
    {
      name: 'score',
      type: 'number',
      max: config.rating.max,
      min: config.rating.step,
    },
  ]

  // Conditionally add the media array field
  if (config.mediaEnabled && config.reviewMedia) {
    fields.push(buildMediaField(config.reviewMedia))
  }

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

  // Cached replies count — always present
  fields.push({
    name: 'repliesCount',
    type: 'number',
    admin: {
      position: 'sidebar',
      readOnly: true,
    },
    defaultValue: 0,
  })

  // Add join field so replies are visible in the Admin Panel
  if (config.repliesEnabled) {
    fields.push({
      name: 'replies',
      type: 'join',
      collection: config.collectionSlugs.replies as any,
      on: 'review',
    })
  }

  // Build hooks
  const beforeChangeHooks: CollectionBeforeChangeHook[] = [
    enforceUser,
    // Strip HTML tags from user-generated text fields before persisting.
    ({ data }) => {
      if (typeof data.title === 'string') data.title = stripHtml(data.title) as string
      if (typeof data.body === 'string') data.body = stripHtml(data.body) as string
      return data
    },
    createEnforceUniqueness(config.collectionSlugs.reviews, (data) => {
      return !!config.collections[data.targetCollection]?.allowMultipleReviews
    }),
    createValidateTarget(config),
    ({ data }) => {
      // NOTE: We intentionally do NOT check whether ratings/reviews are "enabled"
      // here, because this hook only has access to the static developer config
      // (not the runtime admin overrides). The /api/social/review endpoint already
      // validates score presence and review body against the fully merged settings
      // (developer config + admin panel overrides) before the document ever reaches
      // this hook. Duplicating that check here would cause false validation errors
      // when an admin disables ratings at runtime via the admin panel.

      const isReviewEnabled = config.collections[data.targetCollection]?.reviews !== false

      // Strip body/title when reviews are disabled at the static config level.
      // (If enabled at the static level but disabled via admin override, the
      // endpoint already nulls them out before calling payload.create/update.)
      if (!isReviewEnabled) {
        data.body = null
        data.title = null
      }

      return data
    },
    createValidateScore(config.rating),
  ]

  // Add media validation hook if media is enabled
  const mediaHook = createValidateReviewMedia(config.reviewMedia)
  if (mediaHook) {
    beforeChangeHooks.push(mediaHook)
  }

  return {
    slug: config.collectionSlugs.reviews,
    access: {
      create: isAuthenticated,
      delete: isOwnerOrAdmin(config),
      read: canReadReviews(config),
      update: isOwnerOrAdmin(config),
    },
    admin: {
      defaultColumns: ['title', 'user', 'targetCollection', 'targetDoc', 'score', 'createdAt'],
      group: config.adminGroup,
      useAsTitle: 'title',
    },
    fields,
    hooks: {
      afterChange: [
        createRecalculateAfterChange(config),
        async ({ doc, previousDoc, req, operation }) => {
          if (operation === 'update' && previousDoc?.status !== doc?.status) {
            // Audit log: record every admin moderation action
            const adminId = req.user?.id ?? 'unknown'
            req.payload.logger?.info?.({
              action: 'review_moderation',
              adminId,
              reviewId: doc.id,
              targetCollection: doc.targetCollection,
              targetDoc: doc.targetDoc,
              previousStatus: previousDoc?.status ?? null,
              newStatus: doc.status,
              msg: `[Social] Review ${doc.id} status changed from "${previousDoc?.status}" to "${doc.status}" by admin ${adminId}`,
            })

            if (config.callbacks?.onReviewStateChanged) {
              await config.callbacks.onReviewStateChanged({
                previousStatus: previousDoc?.status,
                req,
                review: doc,
              })
            }
          }
        },
      ],
      afterDelete: [createRecalculateAfterDelete(config)],
      beforeChange: beforeChangeHooks,
    },
    indexes: [
      {
        fields: ['targetCollection', 'targetDoc'],
      },
      {
        fields: ['targetCollection', 'targetDoc', 'status'],
      },
      {
        fields: ['targetCollection', 'targetDoc', 'user'],
      },
      {
        fields: ['targetCollection', 'targetDoc', 'score'],
      },
    ],
    timestamps: true,
  }
}
