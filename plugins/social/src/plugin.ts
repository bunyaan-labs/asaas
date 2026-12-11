import type { Config } from 'payload'

import type { SocialPluginConfig, SanitizedSocialConfig } from './types'
import { socialAITools } from './ai/tools'

import { createDislikesCollection } from './collections/dislikes'
import { createFavouritesCollection } from './collections/favourites'
import { createLikesCollection } from './collections/likes'
import { createRepliesCollection } from './collections/replies'
import { createReviewsCollection } from './collections/reviews'
import { createSharesCollection } from './collections/shares'
import { createTestimonialsCollection } from './collections/testimonials'
import { sanitizePluginConfig } from './defaults'
import { createDislikeEndpoint } from './endpoints/dislike'
import { createDistributionEndpoint } from './endpoints/distribution'
import { createExportEndpoint } from './endpoints/export'
import { createFavouriteEndpoint } from './endpoints/favourite'
import { createInteractionsEndpoint } from './endpoints/interactions'
import { createLikeEndpoint } from './endpoints/like'
import { createLikesCountEndpoint } from './endpoints/likesCount'
import { createLikesUsersEndpoint } from './endpoints/likesUsers'
import { createReplyEndpoint, deleteReplyEndpoint } from './endpoints/reply'
import { createReviewEndpoint, deleteReviewEndpoint } from './endpoints/review'
import { createShareEndpoint } from './endpoints/share'
import { createSharesCountEndpoint } from './endpoints/sharesCount'
import { createStatusEndpoint } from './endpoints/status'
import { createUserFavouritesEndpoint } from './endpoints/userFavourites'
import { createUserReviewsEndpoint } from './endpoints/userReviews'
import { getTestimonialsEndpoint, submitTestimonialEndpoint } from './endpoints/testimonials'
import { createDislikesUsersEndpoint } from './endpoints/dislikesUsers'
import { createDislikesCountEndpoint } from './endpoints/dislikesCount'
import { createAggregateFields } from './fields/aggregateFields'
import { createJoinFields } from './fields/joinFields'
import { createSocialSettingsGlobal } from './globals/SocialSettings'
import { createCascadeDelete } from './hooks/cascadeDelete'
import { createPreserveSocialAggregates } from './hooks/preserveSocialAggregates'
import { createUserInteractionsCascadeDelete } from './hooks/cascadeDeleteUserInteractions'
import { resolveReviewMedia } from './utilities/resolveReviewMedia'

/**
 * The main Social plugin function.
 *
 * Uses the standard Payload plugin curried pattern:
 * `(pluginOptions) => (config) => Config`
 */
export const payloadSocialPlugin =
  (pluginOptions: SocialPluginConfig) =>
  (config: Config): Config => {
    // Sanitize and validate all plugin options
    const sanitized: SanitizedSocialConfig = sanitizePluginConfig(pluginOptions)

    // Validate review media config against the Payload config (build-time check)
    const resolvedMedia = resolveReviewMedia(sanitized.reviewMedia, config)
    sanitized.mediaEnabled = resolvedMedia !== null

    if (!config.collections) {
      config.collections = []
    }

    if (!config.globals) {
      config.globals = []
    }

    config.globals.push(createSocialSettingsGlobal(sanitized))

    // ── Add plugin-managed interaction collections ──────────────────────────
    config.collections.push(createLikesCollection(sanitized))

    if (sanitized.dislikesEnabled) {
      config.collections.push(createDislikesCollection(sanitized))
    }

    config.collections.push(createFavouritesCollection(sanitized))
    config.collections.push(createReviewsCollection(sanitized))

    if (sanitized.repliesEnabled) {
      config.collections.push(createRepliesCollection(sanitized))
    }

    if (sanitized.sharesEnabled) {
      config.collections.push(createSharesCollection(sanitized))
    }

    config.collections.push(createTestimonialsCollection(sanitized))

    // ── Inject aggregate fields and join fields into target collections ─────
    config.collections = config.collections.map((collection) => {
      const collectionOptions = sanitized.collections[collection.slug]

      if (!collectionOptions) {
        // Not a target collection — skip
        return collection
      }

      // Add the social aggregate group field
      const aggregateField = createAggregateFields(collectionOptions, sanitized)

      // Add join fields for admin panel reverse relationships
      const joinFields = createJoinFields(collection.slug, collectionOptions, sanitized)

      return {
        ...collection,
        fields: [...(collection.fields || []), aggregateField, ...joinFields],
      }
    })

    /**
     * If the plugin is disabled, we still keep added collections/fields
     * so the database schema is consistent (important for migrations).
     * But we skip endpoints, hooks, and UI components.
     */
    if (sanitized.disabled) {
      return config
    }

    // ── Phase 3: Wire cascade delete hooks into target collections ──────────
    // (Interaction collection hooks are handled in their own factory functions)
    config.collections = config.collections.map((collection) => {
      if (!sanitized.collections[collection.slug]) {
        return collection
      }

      return {
        ...collection,
        hooks: {
          ...(collection.hooks || {}),
          afterDelete: [
            createCascadeDelete(sanitized, collection.slug),
            ...(collection.hooks?.afterDelete || []),
          ],
          beforeChange: [
            ...(collection.hooks?.beforeChange || []),
            // Runs last so it stays authoritative even if a consumer's own
            // beforeChange hook touches the `social` group.
            createPreserveSocialAggregates(),
          ],
        },
      }
    })

    // ── Phase 3.5: Wire GDPR user-deletion cascade into the users collection ─
    // When a user account is deleted, all their social interactions are removed
    // to satisfy the GDPR right to erasure.
    config.collections = config.collections.map((collection) => {
      if (collection.slug !== sanitized.usersCollectionSlug) {
        return collection
      }

      return {
        ...collection,
        hooks: {
          ...(collection.hooks || {}),
          afterDelete: [
            createUserInteractionsCascadeDelete(sanitized),
            ...(collection.hooks?.afterDelete || []),
          ],
        },
      }
    })

    // ── Phase 4: Endpoints will be mounted here ──────────────────────────────
    if (!config.endpoints) {
      config.endpoints = []
    }

    config.endpoints.push(
      {
        handler: createLikeEndpoint(sanitized),
        method: 'post',
        path: '/social/like',
      },
      {
        handler: createFavouriteEndpoint(sanitized),
        method: 'post',
        path: '/social/favourite',
      },
      {
        handler: createReviewEndpoint(sanitized),
        method: 'post',
        path: '/social/review',
      },
      {
        handler: deleteReviewEndpoint(sanitized),
        method: 'delete',
        path: '/social/review',
      },
      {
        handler: createReplyEndpoint(sanitized),
        method: 'post',
        path: '/social/reply',
      },
      {
        handler: deleteReplyEndpoint(sanitized),
        method: 'delete',
        path: '/social/reply',
      },
      {
        handler: createStatusEndpoint(sanitized),
        method: 'get',
        path: '/social/status',
      },
      {
        handler: createInteractionsEndpoint(sanitized),
        method: 'get',
        path: '/social/interactions',
      },
      {
        handler: createDistributionEndpoint(sanitized),
        method: 'get',
        path: '/social/distribution',
      },
      {
        handler: createUserFavouritesEndpoint(sanitized),
        method: 'get',
        path: '/social/user-favourites',
      },
      {
        handler: createLikesCountEndpoint(sanitized),
        method: 'get',
        path: '/social/likes-count',
      },
      {
        handler: createLikesUsersEndpoint(sanitized),
        method: 'get',
        path: '/social/likes-users',
      },
      {
        handler: createDislikesCountEndpoint(sanitized),
        method: 'get',
        path: '/social/dislikes-count',
      },
      {
        handler: createDislikesUsersEndpoint(sanitized),
        method: 'get',
        path: '/social/dislikes-users',
      },
      {
        handler: createUserReviewsEndpoint(sanitized),
        method: 'get',
        path: '/social/user-reviews',
      },
      {
        handler: getTestimonialsEndpoint(sanitized),
        method: 'get',
        path: '/social/testimonials',
      },
      {
        handler: submitTestimonialEndpoint(sanitized),
        method: 'post',
        path: '/social/testimonials/submit',
      },
      {
        handler: createExportEndpoint(sanitized),
        method: 'get',
        path: '/social/export',
      },
    )

    if (sanitized.dislikesEnabled) {
      config.endpoints.push({
        handler: createDislikeEndpoint(sanitized),
        method: 'post',
        path: '/social/dislike',
      })
    }

    if (sanitized.sharesEnabled) {
      config.endpoints.push(
        {
          handler: createShareEndpoint(sanitized),
          method: 'post',
          path: '/social/share',
        },
        {
          handler: createSharesCountEndpoint(sanitized),
          method: 'get',
          path: '/social/shares-count',
        },
      )
    }

    // ── Phase 7: Admin UI components will be wired here ──────────────────────
    if (!config.admin) {
      config.admin = {}
    }
    if (!config.admin.components) {
      config.admin.components = {}
    }
    if (!config.admin.components.views) {
      config.admin.components.views = {}
    }

    if (sanitized.reviewModeration) {
      config.admin.components.views.socialModeration = {
        Component: '@bunyaan/payload-social/admin#ReviewModerationView',
        exact: true,
        path: '/social-moderation',
      } as any
    }

    // AI tools registration (lazy — no hard @bunyaan/payload-ai runtime dep beyond static import)
    if ((pluginOptions as any)?.ai !== false) {
      config = {
        ...config,
        custom: {
          ...config.custom,
          aiTools: [...((config.custom as any)?.aiTools ?? []), ...socialAITools],
        },
      }
    }

    return config
  }

export const socialPlugin = payloadSocialPlugin
