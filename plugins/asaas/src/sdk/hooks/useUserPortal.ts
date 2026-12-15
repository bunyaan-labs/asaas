'use client'

import { useCallback, useEffect, useState } from 'react'
import { useSession } from '@/auth/client'
import { asaasClient } from '../client/createAsaasClient'

export interface UseUserPortalOptions {
  /** Automatically fetch initial customer orders, bookings, addresses & unseen alert count. */
  autoFetch?: boolean
}

/**
 * Unified headless customer portal hook giving custom Account / Dashboard blocks
 * one clean React interface to manage orders, bookings, addresses, favourites,
 * profile updates, and in-app alerts.
 */
export function useUserPortal(options?: UseUserPortalOptions) {
  const { autoFetch = false } = options ?? {}
  const { data: session } = useSession()
  const userId = session?.user?.id ? String(session.user.id) : null

  const [orders, setOrders] = useState<any[]>([])
  const [bookings, setBookings] = useState<any[]>([])
  const [addresses, setAddresses] = useState<any[]>([])
  const [favourites, setFavourites] = useState<any[]>([])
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
        loadProfile(),
        loadAlerts(),
      ])
    } catch (err: any) {
      setError(err?.message || 'Failed to load portal data.')
    } finally {
      setIsLoading(false)
    }
  }, [userId, loadOrders, loadBookings, loadAddresses, loadFavourites, loadProfile, loadAlerts])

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
    loadProfile,
    loadAlerts,
    actions: {
      cancelOrder: asaasClient.commerce.cancelOrder,
      raiseOrderIssue: asaasClient.commerce.raiseOrderIssue,
      requestRefund: asaasClient.commerce.requestRefund,
      claimGuestOrder: asaasClient.commerce.claimGuestOrder,
      saveAddress: asaasClient.commerce.saveAddress,
      deleteAddress: asaasClient.commerce.deleteAddress,
      cancelBooking: asaasClient.bookings.cancelMyBooking,
      rescheduleBooking: asaasClient.bookings.rescheduleMyBooking,
      saveProfile: asaasClient.account.saveProfile,
      setPassword: asaasClient.account.setPassword,
      deleteAccount: asaasClient.account.deleteAccount,
      markAlertAsSeen: asaasClient.notifications.markAsSeen,
      markAllAlertsAsSeen: asaasClient.notifications.markAllAsSeen,
      dismissAlert: asaasClient.notifications.dismissAlert,
    },
  }
}
