/**
 * @bunyaan/asaas — Social & Community Subsystem
 *
 * Re-exports everything from `@bunyaan/payload-social` so consumers of
 * `@bunyaan/asaas` never need to depend on the Social plugin directly.
 *
 * Import paths:
 * ```ts
 * // Plugin factory + all types
 * import { payloadSocialPlugin, SocialPluginConfig } from '@bunyaan/asaas/social'
 *
 * // Client-side UI components (must be in a 'use client' boundary)
 * import { LikeDislike, ReviewsSection, Rating } from '@bunyaan/asaas/social'
 *
 * // Admin panel components (also 'use client')
 * import { SocialStatusWidget, ReviewModerationView } from '@bunyaan/asaas/social'
 *
 * // Integration helper
 * import { defineSocialCollection } from '@bunyaan/asaas/social'
 * ```
 */

// ── 1. Plugin Factory ───────────────────────────────────────────────────────
export { socialPlugin, payloadSocialPlugin } from '@bunyaan/payload-social'

// ── 2. Client UI Components ─────────────────────────────────────────────────
// These are 'use client' components — import inside a client boundary.
export {
  ComposeReply,
  type ComposeReplyProps,
  ComposeReview,
  type ComposeReviewProps,
  Favourite,
  type FavouriteProps,
  LikeDislike,
  type LikeDislikeProps,
  Rating,
  type RatingProps,
  RatingSummary,
  type RatingSummaryProps,
  ReplyCard,
  type ReplyCardProps,
  ReviewCard,
  type ReviewCardProps,
  ReviewsSection,
  type ReviewsSectionProps,
  Share,
  type ShareProps,
  TestimonialForm,
  type TestimonialFormProps,
  Testimonials,
  type Testimonial,
  type SocialStyleProps,
} from '@bunyaan/payload-social/client'

// ── 3. Admin UI Components ──────────────────────────────────────────────────
// Payload Admin panel components. Used when embedding social widgets in the
// admin document sidebar or registering the moderation view.
export {
  SocialStatusWidget,
  StatusWidget,
  ReviewModerationView,
} from '@bunyaan/payload-social/admin'

// ── 4. Integration Helper ───────────────────────────────────────────────────
export { defineSocialCollection } from './plugins/helpers'
export { canReviewPurchasedProduct } from '../ecommerce/access/canReviewProduct'

// ── 5. Public Config Types ──────────────────────────────────────────────────
// Everything a developer needs to type their `plugins.social` option or
// build collection-level social config objects.
export type {
  // Top-level plugin config
  SocialPluginConfig,
  // Per-collection options (passed as values in SocialPluginConfig.collections)
  SocialCollectionOptions,
  // Access control union type: 'public' | boolean | string[] | Function
  SocialFeatureAccess,
  SocialFeatureAccessFn,
  // Rating system config
  SocialRatingConfig,
  // Review media upload config
  SocialReviewMediaConfig,
  // Lifecycle event callbacks
  SocialCallbacks,
} from '@bunyaan/payload-social'

// ── 6. Sanitized Internal Types ─────────────────────────────────────────────
// Useful for advanced consumers building custom admin components, hooks,
// or server actions that read the resolved config at runtime.
export type {
  SanitizedSocialConfig,
  SanitizedCollectionOptions,
  SanitizedRatingConfig,
  SanitizedReviewMediaConfig,
} from '@bunyaan/payload-social'
