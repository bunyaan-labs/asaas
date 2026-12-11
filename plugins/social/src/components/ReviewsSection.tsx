'use client'

import React, { useCallback, useEffect, useReducer, useState } from 'react'

import { fetchStatus as fetchCachedStatus, invalidateStatus } from '../utilities/statusCache'
import { ComposeReview } from './ComposeReview'
import { ReviewCard } from './ReviewCard'
import styles from './styles/social.module.css'

// ---------------------------------------------------------------------------
// Reviews request deduplication cache (HIGH-005)
// Mirrors the shape of statusCache.ts to deduplicate concurrent requests and
// cache page results for a short TTL so multiple components don't trigger
// duplicate network requests.
// ---------------------------------------------------------------------------

const REVIEWS_CACHE_TTL_MS = 5_000

interface ReviewsCacheEntry {
  data: unknown
  expiresAt: number
}

const reviewsResultCache = new Map<string, ReviewsCacheEntry>()
const reviewsInflightCache = new Map<string, Promise<unknown>>()

function reviewsCacheKey(apiBase: string, collection: string, id: string, page: number): string {
  return `reviews:${apiBase}|${collection}|${id}|${page}`
}

async function fetchReviewsPage(
  apiBase: string,
  collection: string,
  id: string,
  page: number,
): Promise<unknown> {
  const key = reviewsCacheKey(apiBase, collection, id, page)
  const now = Date.now()

  // 1. Return cached result if still fresh
  const cached = reviewsResultCache.get(key)
  if (cached && cached.expiresAt > now) return cached.data

  // 2. Deduplicate: return in-flight promise if one already exists
  const inflight = reviewsInflightCache.get(key)
  if (inflight) return inflight

  // 3. Start a new request
  const promise = fetch(
    `${apiBase}/social/interactions?collection=${collection}&id=${id}&type=reviews&page=${page}&limit=10`,
    { cache: 'no-store' },
  )
    .then((res) => {
      if (res.ok) return res.json() as Promise<unknown>
      return null
    })
    .then((data) => {
      reviewsResultCache.set(key, { data, expiresAt: Date.now() + REVIEWS_CACHE_TTL_MS })
      reviewsInflightCache.delete(key)
      return data
    })
    .catch(() => {
      reviewsInflightCache.delete(key)
      return null
    })

  reviewsInflightCache.set(key, promise)
  return promise
}

function invalidateReviews(apiBase: string, collection: string, id: string): void {
  // Remove all pages for this document from the cache
  for (const key of reviewsResultCache.keys()) {
    if (key.startsWith(`reviews:${apiBase}|${collection}|${id}|`)) {
      reviewsResultCache.delete(key)
    }
  }
}

// ---------------------------------------------------------------------------
// useReducer state consolidation (MED-006)
// ---------------------------------------------------------------------------

interface ReviewsState {
  statusLoading: boolean
  reviewsLoading: boolean
  status: any
  reviews: any[]
  fetchError: string | null
  deleteError: string | null
  page: number
  totalPages: number
}

type ReviewsAction =
  | { type: 'STATUS_LOADED'; payload: any }
  | { type: 'STATUS_ERROR' }
  | { type: 'REVIEWS_LOADING' }
  | { type: 'REVIEWS_LOADED'; payload: { docs: any[]; page: number; totalPages: number } }
  | { type: 'REVIEWS_LOADED_MORE'; payload: { docs: any[]; page: number; totalPages: number } }
  | { type: 'REVIEWS_ERROR'; payload: string }
  | { type: 'SET_DELETE_ERROR'; payload: string | null }

const initialReviewsState: ReviewsState = {
  statusLoading: true,
  reviewsLoading: true,
  status: null,
  reviews: [],
  fetchError: null,
  deleteError: null,
  page: 1,
  totalPages: 1,
}

function reviewsReducer(state: ReviewsState, action: ReviewsAction): ReviewsState {
  switch (action.type) {
    case 'STATUS_LOADED':
      return { ...state, status: action.payload, statusLoading: false }
    case 'STATUS_ERROR':
      return { ...state, statusLoading: false }
    case 'REVIEWS_LOADING':
      return { ...state, reviewsLoading: true, fetchError: null }
    case 'REVIEWS_LOADED':
      return {
        ...state,
        reviews: action.payload.docs,
        page: action.payload.page,
        totalPages: action.payload.totalPages,
        reviewsLoading: false,
        fetchError: null,
      }
    case 'REVIEWS_LOADED_MORE':
      return {
        ...state,
        reviews: [...state.reviews, ...action.payload.docs],
        page: action.payload.page,
        totalPages: action.payload.totalPages,
        reviewsLoading: false,
        fetchError: null,
      }
    case 'REVIEWS_ERROR':
      return { ...state, reviewsLoading: false, fetchError: action.payload }
    case 'SET_DELETE_ERROR':
      return { ...state, deleteError: action.payload }
    default:
      return state
  }
}

/**
 * Props for the `ReviewsSection` component.
 */
export interface ReviewsSectionProps {
  /** The base path of the REST API (defaults to '/api') */
  apiBase?: string
  /** Optional CSS class name to apply to the section container */
  className?: string
  /** Callback triggered when the API returns a 401 Unauthorized status */
  onAuthError?: () => void
  /** Optional inline styles to apply to the section container */
  style?: React.CSSProperties
  /** The slug of the Payload CMS collection containing the reviewed item */
  targetCollection: string
  /** The unique ID of the target document */
  targetDoc: string
}

/**
 * `ReviewsSection` is the primary orchestrator for displaying, writing, and listing reviews for an item.
 *
 * **Component Purpose:**
 * - Fetches user interaction status and existing reviews from the backend.
 * - Separates and highlights the current user's review as "Your Review" with editing options.
 * - Coordinates toggling the `ComposeReview` form for creating/editing reviews.
 * - Handles paginated review list fetching with a "Load More" action.
 * - Dispatches a window-level custom `social-review-added` event when a review is submitted.
 *
 * **User Interaction:**
 * - **Writing/Editing:** Clicking "Write a Review" or "Edit Review" opens the creation/edit form.
 * - **Pagination:** Clicking "Load More" appends the next page of reviews to the list.
 * - **Card Interactions:** Supports opening replies on nested review cards.
 */
export const ReviewsSection: React.FC<ReviewsSectionProps> = ({
  apiBase = '/api',
  className = '',
  onAuthError,
  style,
  targetCollection,
  targetDoc,
}) => {
  const [state, dispatch] = useReducer(reviewsReducer, initialReviewsState)
  const {
    statusLoading,
    reviewsLoading,
    status,
    reviews,
    fetchError,
    deleteError,
    page,
    totalPages,
  } = state

  const [composeMode, setComposeMode] = useState<'create' | 'edit' | null>(null)
  const [editingReview, setEditingReview] = useState<any>(null)
  const showCompose = composeMode !== null

  const fetchStatus = useCallback(async () => {
    try {
      const data = await fetchCachedStatus(apiBase, targetCollection, targetDoc)
      if (data) {
        dispatch({ type: 'STATUS_LOADED', payload: data })
      } else {
        dispatch({ type: 'STATUS_ERROR' })
      }
    } catch (_) {
      // Status fetch is a background enhancement — log but don't surface to the user
      console.warn('[Social] Failed to fetch status:', _)
      dispatch({ type: 'STATUS_ERROR' })
    }
  }, [apiBase, targetCollection, targetDoc])

  const fetchReviews = useCallback(
    async (p = 1) => {
      dispatch({ type: 'REVIEWS_LOADING' })
      try {
        const data = await fetchReviewsPage(apiBase, targetCollection, targetDoc, p)
        if (data) {
          if (p === 1) {
            dispatch({
              type: 'REVIEWS_LOADED',
              payload: {
                docs: (data as any).docs,
                page: (data as any).page,
                totalPages: (data as any).totalPages,
              },
            })
          } else {
            dispatch({
              type: 'REVIEWS_LOADED_MORE',
              payload: {
                docs: (data as any).docs,
                page: (data as any).page,
                totalPages: (data as any).totalPages,
              },
            })
          }
        } else {
          dispatch({ type: 'REVIEWS_ERROR', payload: 'Failed to load reviews. Please try again.' })
        }
      } catch (_e) {
        dispatch({
          type: 'REVIEWS_ERROR',
          payload: 'Failed to load reviews. Please check your connection.',
        })
      }
    },
    [apiBase, targetCollection, targetDoc],
  )

  useEffect(() => {
    void fetchStatus()
    void fetchReviews(1)
  }, [fetchStatus, fetchReviews])

  // Listen for settings changes (e.g. admin toggles reviews on/off) and re-fetch
  useEffect(() => {
    const handleSettingsChange = () => {
      invalidateStatus(apiBase, targetCollection, targetDoc)
      invalidateReviews(apiBase, targetCollection, targetDoc)
      void fetchStatus()
      void fetchReviews(1)
    }

    // Re-fetch when the window regains focus (e.g. after admin toggles settings)
    const handleFocus = () => {
      invalidateStatus(apiBase, targetCollection, targetDoc)
      void fetchStatus()
    }

    // Listen for custom events that signal settings or interaction changes
    window.addEventListener('social-settings-changed', handleSettingsChange)
    window.addEventListener('social-review-added', handleSettingsChange)
    window.addEventListener('focus', handleFocus)

    return () => {
      window.removeEventListener('social-settings-changed', handleSettingsChange)
      window.removeEventListener('social-review-added', handleSettingsChange)
      window.removeEventListener('focus', handleFocus)
    }
  }, [apiBase, fetchStatus, fetchReviews, targetCollection, targetDoc])

  const handleReviewSuccess = useCallback(() => {
    setComposeMode(null)
    invalidateStatus(apiBase, targetCollection, targetDoc)
    invalidateReviews(apiBase, targetCollection, targetDoc)
    void fetchStatus()
    void fetchReviews(1)
    // Dispatch an event so other components (like RatingSummary) know to refetch
    window.dispatchEvent(new Event('social-review-added'))
  }, [apiBase, fetchStatus, fetchReviews, targetCollection, targetDoc])

  const handleCancelCompose = useCallback(() => setComposeMode(null), [])

  const handleReplySuccess = useCallback(async () => {
    await fetchReviews(page)
  }, [fetchReviews, page])

  const handleEditReview = useCallback((review: any) => {
    setEditingReview(review)
    setComposeMode('edit')
  }, [])
  const handleWriteReview = useCallback(() => {
    if (status?.canReview === false) return
    setComposeMode('create')
  }, [status?.canReview])

  const handleDeleteReview = useCallback(
    async (review: any) => {
      try {
        dispatch({ type: 'SET_DELETE_ERROR', payload: null })
        const res = await fetch(`${apiBase}/social/review`, {
          body: JSON.stringify({ reviewId: review.id }),
          headers: { 'Content-Type': 'application/json' },
          method: 'DELETE',
        })
        if (!res.ok) {
          if (res.status === 401 && onAuthError) {
            onAuthError()
          } else {
            dispatch({
              type: 'SET_DELETE_ERROR',
              payload: 'Failed to delete review. Please try again.',
            })
          }
          return
        }
        invalidateStatus(apiBase, targetCollection, targetDoc)
        invalidateReviews(apiBase, targetCollection, targetDoc)
        void fetchStatus()
        void fetchReviews(page)
        window.dispatchEvent(new Event('social-review-added'))
      } catch (_) {
        dispatch({
          type: 'SET_DELETE_ERROR',
          payload: 'Failed to delete review. Please check your connection.',
        })
      }
    },
    [apiBase, fetchStatus, fetchReviews, page, onAuthError],
  )

  const handleDeleteReply = useCallback(
    async (reply: any) => {
      try {
        dispatch({ type: 'SET_DELETE_ERROR', payload: null })
        const res = await fetch(`${apiBase}/social/reply`, {
          body: JSON.stringify({ replyId: reply.id }),
          headers: { 'Content-Type': 'application/json' },
          method: 'DELETE',
        })
        if (!res.ok) {
          if (res.status === 401 && onAuthError) {
            onAuthError()
          } else {
            dispatch({
              type: 'SET_DELETE_ERROR',
              payload: 'Failed to delete reply. Please try again.',
            })
          }
          return
        }
        invalidateStatus(apiBase, targetCollection, targetDoc)
        invalidateReviews(apiBase, targetCollection, targetDoc)
        void fetchStatus()
        void fetchReviews(page)
      } catch (_) {
        dispatch({
          type: 'SET_DELETE_ERROR',
          payload: 'Failed to delete reply. Please check your connection.',
        })
      }
    },
    [apiBase, fetchStatus, fetchReviews, page, onAuthError],
  )

  if (statusLoading && reviewsLoading) {
    return (
      <div className={`${styles.reviewsSection} ${className}`} style={style}>
        Loading reviews...
      </div>
    )
  }

  const hasMyReview = !!status?.review

  // Only return null if both reviews AND ratings are completely disabled at the
  // static (developer) config level. An admin toggle in the panel should only
  // block NEW submissions, not hide existing approved reviews/ratings.
  if (
    status &&
    status.reviewsEnabled === false &&
    status.ratingsEnabled === false &&
    !hasMyReview
  ) {
    return null
  }

  return (
    <div className={`${styles.reviewsSection} ${className}`} style={style}>
      {(fetchError || deleteError) && (
        <div
          role="alert"
          style={{
            background: 'var(--social-error-bg, #fff5f5)',
            border: '1px solid var(--social-dislike-active, #cc0000)',
            borderRadius: 'var(--social-radius, 6px)',
            color: 'var(--social-dislike-active, #cc0000)',
            fontSize: '14px',
            marginBottom: '12px',
            padding: '8px 12px',
          }}
        >
          {fetchError || deleteError}
        </div>
      )}
      <div style={{ alignItems: 'center', display: 'flex', justifyContent: 'space-between' }}>
        {' '}
        <h2>{status?.reviewsEnabled ? 'Reviews' : 'Ratings'}</h2>
        {(!hasMyReview || status?.allowMultipleReviews) &&
          !showCompose &&
          status &&
          (status.canReview !== false ? (
            <button
              className={`${styles.button} ${styles.buttonPrimary}`}
              onClick={handleWriteReview}
              type="button"
            >
              {status?.reviewsEnabled ? 'Write a Review' : 'Rate this item'}
            </button>
          ) : (
            <div
              style={{
                fontSize: '12px',
                color: 'var(--social-text-muted)',
                fontStyle: 'italic',
                padding: '4px 8px',
                borderRadius: '6px',
                background: 'var(--social-surface, rgba(0,0,0,0.04))',
              }}
            >
              {!status.currentUserId
                ? status.canReviewReason && status.canReviewReason !== 'Authentication required'
                  ? status.canReviewReason
                  : 'Sign in to write a review'
                : status.canReviewReason || 'Only verified customers can submit a review'}
            </div>
          ))}
      </div>

      {hasMyReview && !showCompose && (
        <div style={{ marginBottom: '24px' }}>
          <h3>{status?.reviewsEnabled ? 'Your Review' : 'Your Rating'}</h3>
          <ReviewCard
            apiBase={apiBase}
            currentUserId={status.currentUserId}
            onDelete={handleDeleteReview}
            onDeleteReply={handleDeleteReply}
            onEdit={handleEditReview}
            onReplySuccess={handleReplySuccess}
            ratingConfig={status.ratingConfig}
            repliesEnabled={status.repliesEnabled}
            review={status.review}
            reviewModeration={status.reviewModeration}
            enableReviewReactions={status.enableReviewReactions}
            reviewsCollectionSlug={status.reviewsCollectionSlug}
            repliesCollectionSlug={status.repliesCollectionSlug}
          />
        </div>
      )}

      {showCompose && status && (
        <div style={{ marginBottom: '24px' }}>
          <ComposeReview
            apiBase={apiBase}
            initialData={composeMode === 'edit' ? editingReview : undefined}
            mediaEnabled={status.mediaEnabled}
            onAuthError={onAuthError}
            onCancel={handleCancelCompose}
            onSuccess={handleReviewSuccess}
            ratingConfig={status.ratingConfig}
            ratingsEnabled={status.ratingsEnabled}
            reviewsEnabled={status.reviewsEnabled}
            targetCollection={targetCollection}
            targetDoc={targetDoc}
          />
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {reviews
          .filter((r) => r.id !== status?.review?.id) // exclude own review if it's already shown above
          .map((review) => (
            <ReviewCard
              apiBase={apiBase}
              currentUserId={status?.currentUserId}
              key={review.id}
              onAuthError={onAuthError}
              onDelete={handleDeleteReview}
              onDeleteReply={handleDeleteReply}
              onEdit={handleEditReview}
              onReplySuccess={handleReplySuccess}
              ratingConfig={status?.ratingConfig || { icon: 'star', max: 5, step: 1 }}
              repliesEnabled={status?.repliesEnabled}
              review={review}
              reviewModeration={status?.reviewModeration}
              enableReviewReactions={status?.enableReviewReactions}
              reviewsCollectionSlug={status?.reviewsCollectionSlug}
              repliesCollectionSlug={status?.repliesCollectionSlug}
            />
          ))}

        {reviews.length === 0 && !hasMyReview && (
          <div style={{ color: 'var(--social-text-muted)' }}>
            {status?.reviewsEnabled ? 'No reviews yet.' : 'No ratings yet.'}
          </div>
        )}
      </div>

      {page < totalPages && (
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '16px' }}>
          <button
            className={`${styles.button} ${styles.buttonSecondary}`}
            disabled={reviewsLoading}
            onClick={() => fetchReviews(page + 1)}
            type="button"
          >
            {reviewsLoading ? 'Loading...' : 'Load More'}
          </button>
        </div>
      )}
    </div>
  )
}
