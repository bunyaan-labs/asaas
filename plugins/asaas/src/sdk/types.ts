import type { PageUrls } from '../core/services/pageUrls.service'
import type { PublicSlotItem } from '../reservations/actions/getPublicSlots.action'

export interface AsaasClientConfig {
  /** Base origin for REST calls (defaults to `''` for same-origin browser calls). */
  baseUrl?: string
  /** Custom `fetch` implementation (useful in tests or SSR/non-browser runtimes). */
  fetchFn?: typeof fetch
  /** Default locale applied to queries when no explicit locale is specified. */
  defaultLocale?: string
}

export interface CollectionQueryOptions {
  where?: Record<string, unknown>
  sort?: string
  limit?: number
  page?: number
  depth?: number
  locale?: string
  draft?: boolean
  select?: Record<string, unknown>
  pagination?: boolean
  signal?: AbortSignal
}

export interface PaginatedListResponse<T = any> {
  docs: T[]
  totalDocs: number
  limit: number
  totalPages: number
  page: number
  pagingCounter?: number
  hasPrevPage: boolean
  hasNextPage: boolean
  prevPage?: number | null
  nextPage?: number | null
}

/**
 * Complete dynamic page URL map combining core `PageUrls` with additional
 * configurable slugs from Website Settings (`settings` global).
 */
export interface ExtendedPageUrls extends PageUrls {
  booking: string
  orderConfirmation: string
  register: string
  forgotPassword: string
  passwordReset: string
  contact: string
  faq: string
  terms: string
  privacy: string
  submitTestimonial: string
  orderDetail: string
  bookingDetail: string
  profile: string
}

export type BookingWizardStep = 'service' | 'resource' | 'datetime' | 'info' | 'confirm'

export interface BookingCustomerInfo {
  name: string
  email: string
  phone: string
  guestsCount: number
  notes: string
}

export interface BookingSlotPeriod {
  id: 'morning' | 'afternoon' | 'evening'
  label: { en: string; ar: string }
  slots: PublicSlotItem[]
}

export interface SocialTargetRef {
  collection: string
  id: string
}

export interface SocialStatusResult {
  likesCount?: number
  dislikesCount?: number
  favouritesCount?: number
  reviewsCount?: number
  ratingsCount?: number
  ratingsAverage?: number
  sharesCount?: number
  liked?: boolean
  disliked?: boolean
  favourited?: boolean
  canReview?: boolean
  canReviewReason?: string
  allowMultipleReviews?: boolean
  likesEnabled?: boolean
  dislikesEnabled?: boolean
  favouritesEnabled?: boolean
  ratingsEnabled?: boolean
  reviewsEnabled?: boolean
  repliesEnabled?: boolean
  sharesEnabled?: boolean
  [key: string]: unknown
}

export interface AvailableLocaleItem {
  code: string
  label: string
  rtl: boolean
}

export interface AsaasEditableFieldProps {
  pageId: string
  blockId: string
  field: string
  locale: string
}

export interface MonthlyAvailabilityMap {
  [dateYmd: string]: { available: boolean }
}
