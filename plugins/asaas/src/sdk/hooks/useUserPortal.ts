'use client'

import { useCallback, useEffect, useState } from 'react'
import { useSession } from '@/auth/client'
import { asaasClient } from '../client/createAsaasClient'

export interface UseUserPortalOptions {
  /** Automatically fetch initial customer orders, bookings, addresses, alerts, reviews, gift cards & subscriptions. */
  autoFetch?: boolean
}

/**
 * Unified headless customer portal hook giving custom Account / Dashboard / Settings
 * blocks one clean React interface to manage orders, bookings, addresses, favourites,
 * reviews, gift cards, subscriptions, profile updates, alerts & notification preferences.
 */
export function useUserPortal(options?: UseUserPortalOptions) {
  const { autoFetch = false } = options ?? {}
  const { data: session } = useSession()
  const userId = session?.user?.id ? String(session.user.id) : null

  const [orders, setOrders] = useState<any[]>([])
  const [bookings, setBookings] = useState<any[]>([])
  const [addresses, setAddresses] = useState<any[]>([])
  const [favourites, setFavourites] = useState<any[]>([])
  const [reviews, setReviews] = useState<any[]>([])
  const [giftCards, setGiftCards] = useState<any[]>([])
  const [subscriptions, setSubscriptions] = useState<any[]>([])
  const [notificationPreferences, setNotificationPreferences] = useState<any | null>(null)
  const [profile, setProfile] = useState<any | null>(null)
  const [alerts, setAlerts] = useState<any[]>([])
  const [unseenAlertsCount, setUnseenAlertsCount] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadOrders = useCallback(async () => {
    const res = await asaasClient.commerce.listMyOrders()
    if (res.success) setOrders(res.orders || [])
    else if (res.error) setError(res.error)
    return res
  }, [])

  const loadBookings = useCallback(
    async (status?: 'upcoming' | 'past' | 'cancelled' | 'all') => {
      const res = await asaasClient.bookings.listMyBookings({ status })
      if (res.success) setBookings(res.bookings || [])
      else if (res.error) setError(res.error)
      return res
    },
    [],
  )

  const loadAddresses = useCallback(async () => {
    const res = await asaasClient.commerce.listMyAddresses()
    if (res.success && res.data) {
      setAddresses((res.data as any).savedAddresses || (res.data as any).addresses || [])
    } else if (res.error) {
      setError(res.error)
    }
    return res
  }, [])

  const loadFavourites = useCallback(async (page = 1, limit = 12) => {
    const res = await asaasClient.commerce.listMyFavourites({ page, limit })
    if (res.success) setFavourites(res.products || [])
    else if (res.error) setError(res.error)
    return res
  }, [])

  const loadReviews = useCallback(async () => {
    if (!userId) return { docs: [] }
    const res = await asaasClient.account.listMyReviews(userId).catch(() => ({ docs: [] }))
    setReviews(res.docs || [])
    return res
  }, [userId])

  const loadGiftCards = useCallback(async () => {
    if (!userId) return []
    const res = await asaasClient.commerce.listMyGiftCards(userId).catch(() => null)
    const cards = Array.isArray(res?.vouchers)
      ? res.vouchers
      : Array.isArray(res?.giftCards)
        ? res.giftCards
        : Array.isArray(res)
          ? res
          : []
    setGiftCards(cards)
    return cards
  }, [userId])

  const loadSubscriptions = useCallback(async () => {
    if (!userId) return { docs: [] }
    const res = await asaasClient.commerce
      .listMySubscriptions(userId)
      .catch(() => ({ docs: [] }))
    setSubscriptions(res.docs || [])
    return res
  }, [userId])

  const loadProfile = useCallback(async () => {
    if (!userId) return null
    const doc = await asaasClient.account.getProfile(userId)
    setProfile(doc)
    return doc
  }, [userId])

  const loadAlerts = useCallback(async () => {
    const [list, count] = await Promise.all([
      asaasClient.notifications.getAlerts({ limit: 20 }),
      asaasClient.notifications.getUnseenCount(),
    ])
    setAlerts(list || [])
    setUnseenAlertsCount(count || 0)
    return { alerts: list, unseenCount: count }
  }, [])

  const loadNotificationPreferences = useCallback(async () => {
    if (!userId) return null
    const prefs = await asaasClient.notifications.getPreferences(userId).catch(() => null)
    setNotificationPreferences(prefs)
    return prefs
  }, [userId])

  const refreshAll = useCallback(async () => {
    if (!userId) return
    setIsLoading(true)
    setError(null)
    try {
      await Promise.all([
        loadOrders(),
        loadBookings(),
        loadAddresses(),
        loadFavourites(),
        loadReviews(),
        loadGiftCards(),
        loadSubscriptions(),
        loadProfile(),
        loadAlerts(),
        loadNotificationPreferences(),
      ])
    } catch (err: any) {
      setError(err?.message || 'Failed to load portal data.')
    } finally {
      setIsLoading(false)
    }
  }, [
    userId,
    loadOrders,
    loadBookings,
    loadAddresses,
    loadFavourites,
    loadReviews,
    loadGiftCards,
    loadSubscriptions,
    loadProfile,
    loadAlerts,
    loadNotificationPreferences,
  ])

  useEffect(() => {
    if (autoFetch && userId) {
      void refreshAll()
    }
  }, [autoFetch, userId, refreshAll])

  return {
    userId,
    isAuthenticated: Boolean(userId),
    orders,
    bookings,
    addresses,
    favourites,
    reviews,
    giftCards,
    subscriptions,
    notificationPreferences,
    profile,
    alerts,
    unseenAlertsCount,
    isLoading,
    error,
    refreshAll,
    loadOrders,
    loadBookings,
    loadAddresses,
    loadFavourites,
    loadReviews,
    loadGiftCards,
    loadSubscriptions,
    loadProfile,
    loadAlerts,
    loadNotificationPreferences,
    actions: {
      getOrder: asaasClient.commerce.getMyOrder,
      cancelOrder: asaasClient.commerce.cancelOrder,
      raiseOrderIssue: asaasClient.commerce.raiseOrderIssue,
      requestRefund: asaasClient.commerce.requestRefund,
      claimGuestOrder: asaasClient.commerce.claimGuestOrder,
      openBillingPortal: asaasClient.commerce.openBillingPortal,
      cancelSubscription: asaasClient.commerce.cancelSubscription,
      saveAddress: asaasClient.commerce.saveAddress,
      deleteAddress: asaasClient.commerce.deleteAddress,
      cancelBooking: asaasClient.bookings.cancelMyBooking,
      rescheduleBooking: asaasClient.bookings.rescheduleMyBooking,
      saveProfile: asaasClient.account.saveProfile,
      deleteReview: asaasClient.account.deleteMyReview,
      setPassword: asaasClient.account.setPassword,
      deleteAccount: asaasClient.account.deleteAccount,
      markAlertAsSeen: asaasClient.notifications.markAsSeen,
      markAllAlertsAsSeen: asaasClient.notifications.markAllAsSeen,
      dismissAlert: asaasClient.notifications.dismissAlert,
      updateNotificationPreferences: asaasClient.notifications.updatePreferences,
    },
  }
}
