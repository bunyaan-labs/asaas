'use client'

import { useCallback, useEffect, useState } from 'react'
import { asaasClient } from '../client/createAsaasClient'
import type { SocialStatusResult } from '../types'

export interface UseSocialEngagementOptions {
  collection: string
  id: string | number
  autoFetch?: boolean
  includeDistribution?: boolean
}

/**
 * Headless social engagement hook wrapping likes, dislikes, favourites, ratings,
 * reviews, replies, and shares for any social-enabled Asaas collection item.
 */
export function useSocialEngagement(options: UseSocialEngagementOptions) {
  const { collection, id, autoFetch = true, includeDistribution = false } = options
  const docId = String(id ?? '')

  const [status, setStatus] = useState<SocialStatusResult | null>(null)
  const [distribution, setDistribution] = useState<{
    distribution: Record<string, number>
    average: number
    count: number
  } | null>(null)
  const [isLoading, setIsLoading] = useState(Boolean(autoFetch && docId))
  const [isMutating, setIsMutating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!collection || !docId) return
    setIsLoading(true)
    setError(null)
    try {
      const target = { collection, id: docId }
      const [statusRes, distRes] = await Promise.all([
        asaasClient.social.getStatus(target),
        includeDistribution
          ? asaasClient.social.getRatingDistribution(target).catch(() => null)
          : Promise.resolve(null),
      ])
      setStatus(statusRes)
      if (distRes) setDistribution(distRes)
    } catch (err: any) {
      setError(err?.message || 'Failed to load social status.')
    } finally {
      setIsLoading(false)
    }
  }, [collection, docId, includeDistribution])

  useEffect(() => {
    if (autoFetch && collection && docId) {
      void refresh()
    }
  }, [autoFetch, collection, docId, refresh])

  const runMutation = useCallback(
    async <T,>(fn: () => Promise<T>, onSuccess?: (res: T) => void): Promise<T | null> => {
      setIsMutating(true)
      setError(null)
      try {
        const res = await fn()
        onSuccess?.(res)
        return res
      } catch (err: any) {
        setError(err?.message || 'Social action failed.')
        return null
      } finally {
        setIsMutating(false)
      }
    },
    [],
  )

  const toggleLike = useCallback(
    () =>
      runMutation(
        () => asaasClient.social.toggleLike({ collection, id: docId }),
        (res) =>
          setStatus((prev) => ({
            ...(prev || {}),
            liked: res.liked,
            likesCount: res.likesCount,
            ...(res.dislikesCount !== undefined ? { dislikesCount: res.dislikesCount } : {}),
            ...(res.liked ? { disliked: false } : {}),
          })),
      ),
    [runMutation, collection, docId],
  )

  const toggleDislike = useCallback(
    () =>
      runMutation(
        () => asaasClient.social.toggleDislike({ collection, id: docId }),
        (res) =>
          setStatus((prev) => ({
            ...(prev || {}),
            disliked: res.disliked,
            dislikesCount: res.dislikesCount,
            ...(res.likesCount !== undefined ? { likesCount: res.likesCount } : {}),
            ...(res.disliked ? { liked: false } : {}),
          })),
      ),
    [runMutation, collection, docId],
  )

  const toggleFavourite = useCallback(
    () =>
      runMutation(
        () => asaasClient.social.toggleFavourite({ collection, id: docId }),
        (res) =>
          setStatus((prev) => ({
            ...(prev || {}),
            favourited: res.favourited,
            favouritesCount: res.favouritesCount,
          })),
      ),
    [runMutation, collection, docId],
  )

  const submitReview = useCallback(
    (input: { score?: number; title?: string; body?: string; media?: Array<string | number>; reviewId?: string }) =>
      runMutation(
        () => asaasClient.social.submitReview({ collection, id: docId, ...input }),
        () => {
          void refresh()
        },
      ),
    [runMutation, collection, docId, refresh],
  )

  const deleteReview = useCallback(
    (reviewId: string) =>
      runMutation(
        () => asaasClient.social.deleteReview(reviewId),
        () => {
          void refresh()
        },
      ),
    [runMutation, refresh],
  )

  const submitReply = useCallback(
    (input: { reviewId: string; body: string; replyId?: string }) =>
      runMutation(() => asaasClient.social.submitReply(input)),
    [runMutation],
  )

  const share = useCallback(
    (
      platform:
        | 'facebook'
        | 'twitter'
        | 'whatsapp'
        | 'telegram'
        | 'linkedin'
        | 'web'
        | 'other',
      url?: string,
    ) =>
      runMutation(
        () => asaasClient.social.recordShare({ collection, id: docId, platform, url }),
        (res) =>
          setStatus((prev) => ({
            ...(prev || {}),
            sharesCount: res.sharesCount,
          })),
      ),
    [runMutation, collection, docId],
  )

  return {
    status,
    distribution,
    isLoading,
    isMutating,
    error,
    refresh,
    toggleLike,
    toggleDislike,
    toggleFavourite,
    submitReview,
    deleteReview,
    submitReply,
    share,
  }
}
