import type { PayloadRequest } from 'payload'

import type { SanitizedCollectionOptions, SanitizedSocialConfig } from '../types'

import { getCachedSocialSettings } from './SocialSettingsCache'

export async function getMergedGlobalSettings(sanitized: SanitizedSocialConfig, req: PayloadRequest) {
  const adminSettings = await getCachedSocialSettings(req.payload, req)

  return {
    mediaEnabled: adminSettings?.enableReviewMedia ?? sanitized.mediaEnabled,
    reviewModeration: adminSettings?.reviewModeration ?? sanitized.reviewModeration,
    enableReviewReactions: adminSettings?.enableReviewReactions ?? sanitized.enableReviewReactions,
  }
}

export async function getMergedCollectionSettings(
  options: SanitizedCollectionOptions,
  collectionSlug: string,
  req: PayloadRequest,
) {
  const adminSettings = await getCachedSocialSettings(req.payload, req)
  const collectionAdminSettings = adminSettings?.[collectionSlug]

  return {
    allowMultipleReviews:
      collectionAdminSettings?.allowMultipleReviews ?? options.allowMultipleReviews,
  }
}
