'use client'

import {
  getPublicSlotsAction,
  type GetPublicSlotsParams,
  type GetPublicSlotsResponse,
} from '@/reservations/actions/getPublicSlots.action'
import {
  finalizeBookingAction,
  type FinalizeBookingData,
} from '@/reservations/actions/finalizeBooking.action'
import {
  getServicesListAction,
  type GetServicesListParams,
} from '@/reservations/actions/getServicesList.action'
import {
  getUserBookingsAction,
  getUserBookingByIdAction,
  userCancelBookingAction,
  userRescheduleBookingAction,
} from '@/reservations/actions/userBooking.action'
import {
  parseSlotHoldResponse,
  formatSlotHoldError,
  releaseHoldByToken,
  releasePendingBookingHold,
} from '@/reservations/utils/slotHold'
import {
  computeServiceBookingPricing,
  type ServicePriceResolver,
} from '@/reservations/utils/servicePayment'
import { getProductFiltersAction } from '@/ecommerce/actions/getProductFilters.action'
import { getDeliveryOptionsAction } from '@/ecommerce/actions/getDeliveryOptions.action'
import { processOfflineCheckout } from '@/payments/adapters/offlineCheckout.action'
import {
  createStripePortalSession,
  type CreatePortalSessionInput,
} from '@/payments/adapters/stripe/createPortalSession.action'
import {
  cancelSubscription as cancelStripeSubscriptionAction,
  type CancelSubscriptionInput,
} from '@/payments/adapters/stripe/cancelSubscription.action'
import { getUserOrdersAction } from '@/ecommerce/actions/userOrders.action'
import { cancelOrderAction } from '@/ecommerce/actions/cancelOrder.action'
import { raiseOrderIssueAction } from '@/ecommerce/actions/orderIssue.action'
import { submitOrderRefundAction } from '@/ecommerce/actions/orderRefund.action'
import { claimGuestOrderAction } from '@/ecommerce/actions/claimGuestOrder.action'
import { getUserFavouritesAction } from '@/ecommerce/actions/userFavourites.action'
import {
  getUserAddressesAction,
  saveUserAddressAction,
  saveCheckoutAddressesAction,
  deleteUserAddressAction,
} from '@/ecommerce/actions/userAddresses.action'
import type { OrderIssueCategory } from '@/ecommerce/services/orderIssue.service'
import type { ReturnedProductItem } from '@/ecommerce/services/orderRefund.service'
import type { CustomerAddress } from '@/ecommerce/services/userAddresses.service'
import {
  getCheckoutTaxesAction,
  getAllTaxesAction,
  type CheckoutTaxesInput,
} from '@/tax/actions/getCheckoutTaxes.action'
import { getPostFiltersAction } from '@/content/actions/getPostFilters.action'
import { performSearchAction, type PerformSearchParams } from '@/search/actions/performSearch.action'
import { getTestimonialsAction } from '@/testimonials/actions/getTestimonials.action'
import { submitTestimonialAction } from '@/testimonials/actions/submitTestimonial.action'
import { getProfileByUserId } from '@/accounts/actions/profiles/getProfileByUserId.action'
import { saveProfile } from '@/accounts/actions/profiles/saveProfile.action'
import { deleteAccount } from '@/accounts/actions/profiles/deleteAccount.action'
import { setUserPasswordAction } from '@/accounts/actions/setUserPassword.action'
import { deleteUserReviewAction } from '@/accounts/actions/deleteUserReview.action'
import {
  addContact,
  subscribeToNewsletter,
  unsubscribeFromNewsletter,
  getNewsletterCategories,
  type SubscribeToNewsletterInput,
  type UnsubscribeFromNewsletterInput,
} from '@bunyaan/payload-marketing/actions'

export interface ContactSubmissionMessages {
  uploadError?: string
  createError?: string
  success?: string
  validationError?: string
}
import {
  getUserAlertsAction,
  getDropdownAlertsAction,
  getUnseenAlertsCountAction,
  markAlertAsSeenAction,
  markAlertsAsSeenAction,
  dismissAlertAction,
} from '@bunyaan/payload-realtime/actions/alerts'
import {
  registerGamificationActivityAction,
  handleDailyLoginActivityAction,
  handleShareContentActivityAction,
} from '@bunyaan/payload-gamifications/actions'
import type { AlertStatus } from '@bunyaan/payload-realtime'
import { createRestTransport } from './restTransport'
import type {
  AsaasClientConfig,
  CollectionQueryOptions,
  MonthlyAvailabilityMap,
  PaginatedListResponse,
  SocialStatusResult,
  SocialTargetRef,
} from '../types'

function buildDocQuery(options?: CollectionQueryOptions, defaultLocale?: string): Record<string, unknown> {
  const query: Record<string, unknown> = {}
  const locale = options?.locale ?? defaultLocale
  if (locale) query.locale = locale
  if (options?.where) query.where = options.where
  if (options?.sort) query.sort = options.sort
  if (options?.limit !== undefined) query.limit = options.limit
  if (options?.page !== undefined) query.page = options.page
  if (options?.depth !== undefined) query.depth = options.depth
  if (options?.draft !== undefined) query.draft = options.draft
  if (options?.select) query.select = options.select
  if (options?.pagination !== undefined) query.pagination = options.pagination
  return query
}

/**
 * Creates a unified, runtime-safe client SDK instance giving custom blocks, headers,
 * and footers one entry point to read/write Payload collections, globals, bookings,
 * commerce, content, search, accounts, social interactions, marketing, gamification,
 * and notifications without manually wiring internal endpoints or Server Actions.
 */
export function createAsaasClient(config?: AsaasClientConfig) {
  const transport = createRestTransport(config)
  const defaultLocale = config?.defaultLocale

  // ── 1. Generic Payload Collections ─────────────────────────────────────────
  const collections = {
    find<T = any>(
      collection: string,
      options?: CollectionQueryOptions,
    ): Promise<PaginatedListResponse<T>> {
      return transport.request<PaginatedListResponse<T>>(
        `/api/${encodeURIComponent(collection)}`,
        {
          method: 'GET',
          query: buildDocQuery(options, defaultLocale),
          signal: options?.signal,
        },
      )
    },

    findById<T = any>(
      collection: string,
      id: string | number,
      options?: { depth?: number; locale?: string; draft?: boolean; signal?: AbortSignal },
    ): Promise<T> {
      const query: Record<string, unknown> = {}
      const locale = options?.locale ?? defaultLocale
      if (locale) query.locale = locale
      if (options?.depth !== undefined) query.depth = options.depth
      if (options?.draft !== undefined) query.draft = options.draft

      return transport.request<T>(
        `/api/${encodeURIComponent(collection)}/${encodeURIComponent(String(id))}`,
        {
          method: 'GET',
          query,
          signal: options?.signal,
        },
      )
    },

    async findBySlug<T = any>(
      collection: string,
      slug: string,
      options?: { depth?: number; locale?: string; draft?: boolean; signal?: AbortSignal },
    ): Promise<T | null> {
      const res = await collections.find<T>(collection, {
        where: { slug: { equals: slug } },
        limit: 1,
        depth: options?.depth ?? 2,
        locale: options?.locale,
        draft: options?.draft,
        signal: options?.signal,
      })
      return res.docs?.[0] ?? null
    },

    create<T = any>(
      collection: string,
      data: Record<string, unknown>,
      options?: { locale?: string; depth?: number },
    ): Promise<{ doc: T; message?: string }> {
      const query: Record<string, unknown> = {}
      const locale = options?.locale ?? defaultLocale
      if (locale) query.locale = locale
      if (options?.depth !== undefined) query.depth = options.depth

      return transport.request<{ doc: T; message?: string }>(
        `/api/${encodeURIComponent(collection)}`,
        {
          method: 'POST',
          query,
          body: JSON.stringify(data),
        },
      )
    },

    update<T = any>(
      collection: string,
      id: string | number,
      data: Record<string, unknown>,
      options?: { locale?: string; depth?: number },
    ): Promise<{ doc: T; message?: string }> {
      const query: Record<string, unknown> = {}
      const locale = options?.locale ?? defaultLocale
      if (locale) query.locale = locale
      if (options?.depth !== undefined) query.depth = options.depth

      return transport.request<{ doc: T; message?: string }>(
        `/api/${encodeURIComponent(collection)}/${encodeURIComponent(String(id))}`,
        {
          method: 'PATCH',
          query,
          body: JSON.stringify(data),
        },
      )
    },

    remove<T = any>(collection: string, id: string | number): Promise<{ doc: T; message?: string }> {
      return transport.request<{ doc: T; message?: string }>(
        `/api/${encodeURIComponent(collection)}/${encodeURIComponent(String(id))}`,
        {
          method: 'DELETE',
        },
      )
    },
  }

  // ── 2. Payload Globals ─────────────────────────────────────────────────────
  const globals = {
    get<T = any>(
      slug: string,
      options?: { depth?: number; locale?: string; draft?: boolean; signal?: AbortSignal },
    ): Promise<T> {
      const query: Record<string, unknown> = {}
      const locale = options?.locale ?? defaultLocale
      if (locale) query.locale = locale
      if (options?.depth !== undefined) query.depth = options.depth
      if (options?.draft !== undefined) query.draft = options.draft

      return transport.request<T>(`/api/globals/${encodeURIComponent(slug)}`, {
        method: 'GET',
        query,
        signal: options?.signal,
      })
    },
  }

  // ── 3. Reservations & Bookings ─────────────────────────────────────────────
  const bookings = {
    listServices<T = any>(options?: CollectionQueryOptions): Promise<PaginatedListResponse<T>> {
      const activeWhere = options?.where
        ? { and: [{ active: { equals: true } }, options.where] }
        : { active: { equals: true } }
      return collections.find<T>('services', {
        limit: 100,
        depth: 2,
        ...options,
        where: activeWhere,
      })
    },

    queryServices(params?: GetServicesListParams) {
      return getServicesListAction(params)
    },

    async getService<T = any>(
      idOrSlug: string | number,
      options?: { depth?: number; locale?: string; signal?: AbortSignal },
    ): Promise<T | null> {
      const bySlug = await collections.findBySlug<T>('services', String(idOrSlug), options)
      if (bySlug) return bySlug
      return collections
        .findById<T>('services', idOrSlug, {
          depth: options?.depth ?? 2,
          locale: options?.locale,
          signal: options?.signal,
        })
        .catch(() => null)
    },

    listResources<T = any>(options?: {
      serviceId?: string | number
      limit?: number
      depth?: number
      locale?: string
      signal?: AbortSignal
    }): Promise<PaginatedListResponse<T>> {
      const filters: Array<Record<string, unknown>> = [{ active: { equals: true } }]
      if (options?.serviceId != null) {
        filters.push({ services: { in: [String(options.serviceId)] } })
      }
      return collections.find<T>('resources', {
        where: filters.length === 1 ? filters[0] : { and: filters },
        limit: options?.limit ?? 100,
        depth: options?.depth ?? 2,
        locale: options?.locale,
        signal: options?.signal,
      })
    },

    getMonthlyAvailability(params: {
      serviceId: string | number
      month: string
      resourceId?: string | number | null
      locale?: string
      signal?: AbortSignal
    }): Promise<{
      success: boolean
      month: string
      serviceId: string
      resourceId: string | null
      days: MonthlyAvailabilityMap
      error?: string
    }> {
      const query: Record<string, unknown> = {
        serviceId: String(params.serviceId),
        month: params.month,
      }
      if (params.resourceId) query.resourceId = String(params.resourceId)
      const locale = params.locale ?? defaultLocale
      if (locale) query.locale = locale

      return transport.request('/api/availability/monthly', {
        method: 'GET',
        query,
        signal: params.signal,
      })
    },

    getSlots(params: GetPublicSlotsParams): Promise<GetPublicSlotsResponse> {
      return getPublicSlotsAction(params)
    },

    computePricing(
      service: Record<string, any> | null | undefined,
      options?: { currency?: string | null; resolvePrice?: ServicePriceResolver },
    ) {
      return computeServiceBookingPricing({
        service,
        activeCurrency: options?.currency,
        resolvePrice: options?.resolvePrice,
      })
    },

    async holdSlot(params: {
      serviceId: string | number
      resourceId?: string | number | null
      startTime: string
      endTime: string
      ttlMinutes?: number
      locale?: string
    }): Promise<{
      success: boolean
      token?: string
      holdId?: string
      expiresAt?: string
      error?: string
    }> {
      const locale = params.locale ?? defaultLocale ?? 'en'
      try {
        const res = await transport.fetchFn(transport.buildUrl('/api/reserve/hold'), {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            service: params.serviceId,
            ...(params.resourceId ? { resource: params.resourceId } : {}),
            startTime: params.startTime,
            endTime: params.endTime,
            ttlMinutes: params.ttlMinutes ?? 5,
          }),
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok) {
          return { success: false, error: formatSlotHoldError(data, locale) }
        }
        const parsed = parseSlotHoldResponse(data)
        if (!parsed.hasHold) {
          return { success: false, error: formatSlotHoldError(data, locale) }
        }
        return {
          success: true,
          token: parsed.token,
          holdId: parsed.holdId,
          expiresAt: parsed.expiresAt,
        }
      } catch (err: any) {
        return {
          success: false,
          error: err?.message || formatSlotHoldError({}, locale),
        }
      }
    },

    releaseHold(token: string | null | undefined): Promise<boolean> {
      return releaseHoldByToken(token, {
        baseUrl: transport.baseUrl,
        fetchFn: transport.fetchFn,
      })
    },

    releasePendingHold(): Promise<boolean> {
      return releasePendingBookingHold({
        baseUrl: transport.baseUrl,
        fetchFn: transport.fetchFn,
      })
    },

    finalizeBooking(data: FinalizeBookingData) {
      return finalizeBookingAction(data)
    },

    listMyBookings(params?: {
      status?: 'upcoming' | 'past' | 'cancelled' | 'all'
      page?: number
      limit?: number
    }) {
      return getUserBookingsAction(params)
    },

    getMyBooking(bookingId: string) {
      return getUserBookingByIdAction({ bookingId })
    },

    cancelMyBooking(params: { reservationId: string; reason?: string }) {
      return userCancelBookingAction(params)
    },

    rescheduleMyBooking(params: {
      reservationId: string
      newStartTime: string
      newEndTime?: string
      notes?: string
    }) {
      return userRescheduleBookingAction(params)
    },
  }

  // ── 4. eCommerce, Shipping, Coupons & Orders ───────────────────────────────
  const commerce = {
    listProducts<T = any>(options?: CollectionQueryOptions): Promise<PaginatedListResponse<T>> {
      const publishedWhere = options?.where
        ? { and: [{ _status: { equals: 'published' } }, options.where] }
        : { _status: { equals: 'published' } }
      return collections.find<T>('products', {
        limit: 24,
        depth: 2,
        ...options,
        where: publishedWhere,
      })
    },

    async getProduct<T = any>(
      idOrSlug: string | number,
      options?: { depth?: number; locale?: string; signal?: AbortSignal },
    ): Promise<T | null> {
      const bySlug = await collections.findBySlug<T>('products', String(idOrSlug), options)
      if (bySlug) return bySlug
      return collections
        .findById<T>('products', idOrSlug, {
          depth: options?.depth ?? 2,
          locale: options?.locale,
          signal: options?.signal,
        })
        .catch(() => null)
    },

    getProductFilters(showOnlyFavourites?: boolean) {
      return getProductFiltersAction(showOnlyFavourites)
    },

    getDeliveryOptions(params: {
      countryCode: string
      currency: string
      subtotal: number
      cartItemProductIds?: string[]
    }) {
      return getDeliveryOptionsAction(params)
    },

    getCheckoutTaxes(input?: CheckoutTaxesInput) {
      return getCheckoutTaxesAction(input)
    },

    getAllTaxes() {
      return getAllTaxesAction()
    },

    validateCoupon(params: { code: string; subtotal: number }) {
      return transport.request<{
        valid: boolean
        code?: string
        type?: 'percentage' | 'fixed'
        value?: number
        discountAmount?: number
        error?: string
      }>('/api/coupons/validate', {
        method: 'POST',
        body: JSON.stringify(params),
      })
    },

    validateVoucher(params: {
      code: string
      subtotal: number
      currency: string
      userId?: string
    }) {
      return transport.request<{
        valid: boolean
        id?: string
        voucherId?: string
        code?: string
        applicableAmount?: number
        appliedAmount?: number
        initialValue?: number
        newBalance?: number
        remainingBalance?: number
        error?: string
      }>('/api/vouchers/validate', {
        method: 'POST',
        body: JSON.stringify(params),
      })
    },

    processOfflineCheckout,

    listMyOrders() {
      return getUserOrdersAction()
    },

    async getMyOrder(orderId: string) {
      const res = await getUserOrdersAction()
      if (!res.success) {
        return { success: false, order: null, error: res.error }
      }
      const order =
        (res.orders || []).find(
          (o: any) =>
            String(o.id) === String(orderId) ||
            (o.reference != null && String(o.reference) === String(orderId)),
        ) ?? null
      return { success: true, order }
    },

    listMyGiftCards(userId: string, signal?: AbortSignal) {
      return transport.request<{ vouchers?: any[]; giftCards?: any[] }>(
        `/api/vouchers/user/${encodeURIComponent(userId)}`,
        {
          method: 'GET',
          signal,
        },
      )
    },

    listMySubscriptions(userId: string, options?: CollectionQueryOptions) {
      const userWhere = { user: { equals: userId } }
      return collections.find('subscriptions', {
        sort: '-createdAt',
        limit: 50,
        ...options,
        where: options?.where ? { and: [userWhere, options.where] } : userWhere,
      })
    },

    openBillingPortal(input: CreatePortalSessionInput) {
      return createStripePortalSession(input)
    },

    cancelSubscription(input: CancelSubscriptionInput) {
      return cancelStripeSubscriptionAction(input)
    },

    cancelOrder(params: { orderId: string; reason?: string; notes?: string }) {
      return cancelOrderAction(params)
    },

    raiseOrderIssue(params: {
      orderId: string
      category: OrderIssueCategory
      subject: string
      message: string
    }) {
      return raiseOrderIssueAction(params)
    },

    requestRefund(params: {
      transactionId: string
      refundType: 'full' | 'partial'
      returnItems: ReturnedProductItem[]
      requestedAmount: number
      reason: string
      customerNotes?: string
    }) {
      return submitOrderRefundAction(params)
    },

    claimGuestOrder(orderNumber: string) {
      return claimGuestOrderAction(orderNumber)
    },

    listMyFavourites(params?: { page?: number; limit?: number; locale?: string }) {
      return getUserFavouritesAction(params)
    },

    listMyAddresses() {
      return getUserAddressesAction()
    },

    saveAddress(params: {
      address: Partial<CustomerAddress>
      addressType?: 'billing' | 'shipping' | 'both'
      isDefault?: boolean
    }) {
      return saveUserAddressAction(params)
    },

    saveCheckoutAddresses(params: {
      billingAddress: CustomerAddress
      shippingAddress: CustomerAddress
      sameAsBilling: boolean
      saveToAccount: boolean
    }) {
      return saveCheckoutAddressesAction(params)
    },

    deleteAddress(addressId: string) {
      return deleteUserAddressAction({ addressId })
    },
  }

  // ── 5. Content, Categories, Forms & Navigation Globals ─────────────────────
  const content = {
    listPosts<T = any>(options?: CollectionQueryOptions): Promise<PaginatedListResponse<T>> {
      const publishedWhere = options?.where
        ? { and: [{ _status: { equals: 'published' } }, options.where] }
        : { _status: { equals: 'published' } }
      return collections.find<T>('posts', {
        sort: '-publishedAt',
        limit: 12,
        depth: 1,
        ...options,
        where: publishedWhere,
      })
    },

    async getPost<T = any>(
      idOrSlug: string | number,
      options?: { depth?: number; locale?: string; signal?: AbortSignal },
    ): Promise<T | null> {
      const bySlug = await collections.findBySlug<T>('posts', String(idOrSlug), options)
      if (bySlug) return bySlug
      return collections
        .findById<T>('posts', idOrSlug, {
          depth: options?.depth ?? 2,
          locale: options?.locale,
          signal: options?.signal,
        })
        .catch(() => null)
    },

    getPostFilters(showOnlyFavourites?: boolean) {
      return getPostFiltersAction(showOnlyFavourites)
    },

    listFaqs<T = any>(options?: CollectionQueryOptions): Promise<PaginatedListResponse<T>> {
      return collections.find<T>('faqs', {
        limit: 50,
        ...options,
      })
    },

    listCategories<T = any>(options?: {
      rootSlug?: string
      limit?: number
      locale?: string
      signal?: AbortSignal
    }): Promise<PaginatedListResponse<T>> {
      const where = options?.rootSlug
        ? { rootSlug: { equals: options.rootSlug } }
        : undefined
      return collections.find<T>('categories', {
        limit: options?.limit ?? 100,
        locale: options?.locale,
        where,
        signal: options?.signal,
      })
    },

    listTags<T = any>(options?: CollectionQueryOptions): Promise<PaginatedListResponse<T>> {
      return collections.find<T>('tags', { limit: 100, ...options })
    },

    getHeader<T = any>(locale?: string): Promise<T> {
      return globals.get<T>('header', { depth: 1, locale })
    },

    getFooter<T = any>(locale?: string): Promise<T> {
      return globals.get<T>('footer', { depth: 1, locale })
    },

    submitForm(
      formId: string | number,
      submissionData: Array<{ field: string; value: unknown }> | Record<string, unknown>,
    ) {
      const normalizedSubmissionData = Array.isArray(submissionData)
        ? submissionData
        : Object.entries(submissionData).map(([field, value]) => ({ field, value }))

      return transport.request<{ doc?: any; message?: string }>('/api/form-submissions', {
        method: 'POST',
        body: JSON.stringify({
          form: formId,
          submissionData: normalizedSubmissionData,
        }),
      })
    },
  }

  // ── 6. Site-Wide Search ────────────────────────────────────────────────────
  const search = {
    query(params: PerformSearchParams) {
      return performSearchAction(params)
    },
  }

  // ── 7. Accounts, Profiles & Security ───────────────────────────────────────
  const account = {
    getProfile(userId: string) {
      return getProfileByUserId(userId)
    },

    saveProfile(input: Parameters<typeof saveProfile>[0]) {
      return saveProfile(input)
    },

    setPassword(password: string) {
      return setUserPasswordAction({ password })
    },

    deleteAccount() {
      return deleteAccount()
    },

    deleteMyReview(reviewId: string) {
      return deleteUserReviewAction({ reviewId })
    },

    listMyReviews(userId: string, options?: CollectionQueryOptions) {
      const userWhere = { user: { equals: userId } }
      return collections.find('social-reviews', {
        sort: '-createdAt',
        limit: 50,
        ...options,
        where: options?.where ? { and: [userWhere, options.where] } : userWhere,
      })
    },

    async getPublicProfile<T = any>(
      userId: string,
      options?: { locale?: string; signal?: AbortSignal },
    ): Promise<T | null> {
      const res = await collections.find<T>('profiles', {
        where: { user: { equals: userId } },
        limit: 1,
        depth: 1,
        locale: options?.locale,
        signal: options?.signal,
      })
      return res.docs?.[0] ?? null
    },

    getTwoFactorStatus(signal?: AbortSignal) {
      return transport.request<{
        signedIn: boolean
        allowedForUser?: boolean
        requiredForUser?: boolean
        twoFactorEnabled?: boolean
        needsSetup?: boolean
        isAdmin?: boolean
        isEditor?: boolean
        isStaff?: boolean
        twoFactorPath?: string
        twoFactorSetupPath?: string
      }>('/api/two-factor-status', {
        method: 'GET',
        signal,
      })
    },
  }

  // ── 8. Social Engagement & Testimonials ────────────────────────────────────
  const social = {
    getStatus(target: SocialTargetRef, signal?: AbortSignal): Promise<SocialStatusResult> {
      return transport.request<SocialStatusResult>('/api/social/status', {
        method: 'GET',
        query: { collection: target.collection, id: target.id },
        signal,
      })
    },

    getRatingDistribution(target: SocialTargetRef, signal?: AbortSignal) {
      return transport.request<{
        distribution: Record<string, number>
        average: number
        count: number
      }>('/api/social/distribution', {
        method: 'GET',
        query: { collection: target.collection, id: target.id },
        signal,
      })
    },

    getInteractions(
      params: SocialTargetRef & {
        type?: 'reviews' | 'ratings'
        page?: number
        limit?: number
        sort?: 'newest' | 'oldest' | 'highest' | 'lowest'
        signal?: AbortSignal
      },
    ) {
      return transport.request<PaginatedListResponse>('/api/social/interactions', {
        method: 'GET',
        query: {
          collection: params.collection,
          id: params.id,
          type: params.type ?? 'reviews',
          page: params.page ?? 1,
          limit: params.limit ?? 10,
          sort: params.sort ?? 'newest',
        },
        signal: params.signal,
      })
    },

    toggleLike(target: SocialTargetRef) {
      return transport.request<{ liked: boolean; likesCount: number; dislikesCount?: number }>(
        '/api/social/like',
        {
          method: 'POST',
          body: JSON.stringify({ collection: target.collection, id: target.id }),
        },
      )
    },

    toggleDislike(target: SocialTargetRef) {
      return transport.request<{ disliked: boolean; dislikesCount: number; likesCount?: number }>(
        '/api/social/dislike',
        {
          method: 'POST',
          body: JSON.stringify({ collection: target.collection, id: target.id }),
        },
      )
    },

    toggleFavourite(target: SocialTargetRef) {
      return transport.request<{ favourited: boolean; favouritesCount: number }>(
        '/api/social/favourite',
        {
          method: 'POST',
          body: JSON.stringify({ collection: target.collection, id: target.id }),
        },
      )
    },

    submitReview(params: {
      collection: string
      id: string
      score?: number
      title?: string
      body?: string
      media?: Array<string | number>
      reviewId?: string
    }) {
      return transport.request('/api/social/review', {
        method: 'POST',
        body: JSON.stringify(params),
      })
    },

    deleteReview(reviewId: string) {
      return transport.request<{ deleted: boolean; reviewsCount: number }>('/api/social/review', {
        method: 'DELETE',
        body: JSON.stringify({ reviewId }),
      })
    },

    submitReply(params: { reviewId: string; body: string; replyId?: string }) {
      return transport.request('/api/social/reply', {
        method: 'POST',
        body: JSON.stringify(params),
      })
    },

    recordShare(params: {
      collection: string
      id: string
      platform:
        | 'facebook'
        | 'twitter'
        | 'whatsapp'
        | 'telegram'
        | 'linkedin'
        | 'web'
        | 'other'
      url?: string
    }) {
      return transport.request<{ sharesCount: number }>('/api/social/share', {
        method: 'POST',
        body: JSON.stringify(params),
      })
    },

    getTestimonials() {
      return getTestimonialsAction()
    },

    submitTestimonial(formData: FormData) {
      return submitTestimonialAction(formData)
    },
  }

  // ── 9. Marketing & Newsletters ─────────────────────────────────────────────
  const marketing = {
    submitContact(
      data: {
        name?: string
        email?: string
        phone?: string
        subject?: string
        message?: string
        userId?: string
        attachments?: any[]
        [key: string]: unknown
      },
      messages?: ContactSubmissionMessages,
    ) {
      return addContact(data, messages)
    },

    subscribeNewsletter(input: string | SubscribeToNewsletterInput, options?: { name?: string; categories?: string[] }) {
      return subscribeToNewsletter(input, options)
    },

    unsubscribeNewsletter(input: UnsubscribeFromNewsletterInput) {
      return unsubscribeFromNewsletter(input)
    },

    getNewsletterCategories() {
      return getNewsletterCategories()
    },
  }

  // ── 10. Gamification ───────────────────────────────────────────────────────
  const gamification = {
    registerActivity(params: Parameters<typeof registerGamificationActivityAction>[0]) {
      return registerGamificationActivityAction(params)
    },

    claimDailyLogin() {
      return handleDailyLoginActivityAction()
    },

    recordShareActivity(params: Parameters<typeof handleShareContentActivityAction>[0]) {
      return handleShareContentActivityAction(params)
    },

    getUserProgress(userId: string, signal?: AbortSignal) {
      return transport.request(`/api/gamification/user/${encodeURIComponent(userId)}`, {
        method: 'GET',
        signal,
      })
    },
  }

  // ── 11. Alerts & Notifications ─────────────────────────────────────────────
  const notifications = {
    getAlerts(options?: {
      limit?: number
      status?: AlertStatus | 'all'
      unseenOnly?: boolean
      sort?: string | string[]
    }) {
      return getUserAlertsAction(options)
    },

    getDropdownAlerts(options?: {
      page?: number
      limit?: number
      status?: AlertStatus | 'all'
      unseenOnly?: boolean
      sort?: string | string[]
    }) {
      return getDropdownAlertsAction(options)
    },

    getUnseenCount() {
      return getUnseenAlertsCountAction()
    },

    markAsSeen(alertId: string | number) {
      return markAlertAsSeenAction(alertId)
    },

    markAllAsSeen(alertIds?: (string | number)[] | string | number) {
      return markAlertsAsSeenAction(alertIds)
    },

    dismissAlert(alertId: string | number) {
      return dismissAlertAction(alertId)
    },

    async getPreferences(userId?: string, signal?: AbortSignal) {
      const res = await collections.find('notification-preferences', {
        where: userId ? { user: { equals: userId } } : undefined,
        limit: 1,
        signal,
      })
      return res.docs?.[0] ?? null
    },

    updatePreferences(params: {
      docId?: string | null
      userId?: string
      categories: any[]
      quietHours?: any
    }) {
      const body: Record<string, unknown> = {
        categories: params.categories,
        ...(params.quietHours !== undefined ? { quietHours: params.quietHours } : {}),
      }
      if (!params.docId && params.userId) {
        body.user = params.userId
      }
      if (params.docId) {
        return collections.update('notification-preferences', params.docId, body)
      }
      return collections.create('notification-preferences', body)
    },
  }

  return {
    collections,
    globals,
    bookings,
    commerce,
    content,
    search,
    account,
    social,
    marketing,
    gamification,
    notifications,
  }
}

export type AsaasClient = ReturnType<typeof createAsaasClient>

/**
 * Default browser-ready Asaas SDK client singleton for custom blocks, headers, and footers.
 */
export const asaasClient: AsaasClient = createAsaasClient()

/**
 * Short alias for `asaasClient`.
 */
export const asaas: AsaasClient = asaasClient
