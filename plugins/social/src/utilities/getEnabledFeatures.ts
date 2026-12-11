import type { PayloadRequest } from 'payload'

import type { SanitizedCollectionOptions } from '../types'

import { isFeatureEnabled } from '../defaults'
import { getCachedSocialSettings } from './SocialSettingsCache'

export type SocialFeatureKey =
  | 'dislikes'
  | 'favourites'
  | 'likes'
  | 'ratings'
  | 'replies'
  | 'reviews'
  | 'shares'

/**
 * Resolves which features are enabled for a given collection by
 * intersecting the developer's static configuration with the admin's
 * runtime Global overrides.
 * Returns a set of enabled feature keys.
 */
export async function getEnabledFeatures(
  options: SanitizedCollectionOptions,
  collectionSlug: string,
  req: PayloadRequest,
): Promise<Set<SocialFeatureKey>> {
  const features = new Set<SocialFeatureKey>()

  const adminSettings = await getCachedSocialSettings(req.payload, req)

  const checkFeature = (key: SocialFeatureKey) => {
    if (isFeatureEnabled(options[key])) {
      const collectionAdminSettings = adminSettings?.[collectionSlug]
      // If the admin specifically toggled this off, do not add it
      if (collectionAdminSettings && collectionAdminSettings[key] === false) {
        return
      }
      features.add(key)
    }
  }

  checkFeature('likes')
  checkFeature('dislikes')
  checkFeature('favourites')
  checkFeature('ratings')
  checkFeature('reviews')
  checkFeature('replies')
  checkFeature('shares')

  // Replies are only meaningful when reviews exist to reply to.
  // If reviews are disabled (by either developer config or admin override),
  // suppress replies regardless of their own setting.
  if (!features.has('reviews')) {
    features.delete('replies')
  }

  return features
}
