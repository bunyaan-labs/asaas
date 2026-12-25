'use client'
import { useState, useCallback, useEffect, useContext } from 'react'
import { RoomEvent } from 'livekit-client'
import { LiveRoomContext } from '../components/primitives/LiveRoomProvider'
import { useLiveKitClient } from '../components/primitives/LiveKitClientProvider'
import { decodeDataPacket, LIVEKIT_DATA_TOPICS } from '../sdk/protocol'

const SHOPPING_TOPIC = LIVEKIT_DATA_TOPICS.shopping

export interface PinnedProduct {
  id: string
  title: string
  price: number
  currency: string
  imageUrl?: string
  slug: string
}

export interface FlashDeal {
  product: PinnedProduct
  discountPercent: number
  expiresAt: number
}

export interface UseLiveShoppingReturn {
  pinnedProduct: PinnedProduct | null
  flashDeal: FlashDeal | null
  isFlashDealActive: boolean
  flashDealSecondsRemaining: number
  pinProduct: (product: PinnedProduct) => void
  unpinProduct: () => void
  triggerFlashSale: (product: PinnedProduct, discountPercent: number, durationSeconds: number) => void
}

export function useLiveShopping(): UseLiveShoppingReturn {
  const ctx = useContext(LiveRoomContext)
  const room = ctx?.room ?? null
  const roomSlug = ctx?.roomSlug ?? ''
  const client = useLiveKitClient()

  const [pinnedProduct, setPinnedProduct] = useState<PinnedProduct | null>(null)
  const [flashDeal, setFlashDeal] = useState<FlashDeal | null>(null)
  const [flashDealSecondsRemaining, setFlashDealSecondsRemaining] = useState(0)

  const broadcast = useCallback(
    (data: Record<string, unknown>) => {
      if (!roomSlug) return
      void client
        .broadcastData(roomSlug, { topic: SHOPPING_TOPIC, data: { type: 'shopping', ...data } })
        .catch(() => {
          /* surface via caller if needed */
        })
    },
    [client, roomSlug],
  )

  // Only honor server-originated shopping events (`!participant`) to prevent viewer spoofing.
  useEffect(() => {
    if (!room) return
    const handler = (
      payload: Uint8Array,
      participant?: { identity?: string },
      _kind?: unknown,
      topic?: string,
    ) => {
      if (topic && topic !== SHOPPING_TOPIC) return
      if (participant) return
      const data = decodeDataPacket<{
        type?: string
        action?: string
        product?: PinnedProduct
        discountPercent?: number
        expiresAt?: number
      }>(payload)
      if (!data || data.type !== 'shopping') return
      if (data.action === 'pin' && data.product) setPinnedProduct(data.product)
      if (data.action === 'unpin') setPinnedProduct(null)
      if (data.action === 'flash' && data.product && data.discountPercent && data.expiresAt) {
        setFlashDeal({
          product: data.product,
          discountPercent: data.discountPercent,
          expiresAt: data.expiresAt,
        })
      }
      if (data.action === 'flash_end') setFlashDeal(null)
    }
    room.on(RoomEvent.DataReceived, handler)
    return () => {
      room.off(RoomEvent.DataReceived, handler)
    }
  }, [room])

  // Flash deal countdown
  useEffect(() => {
    if (!flashDeal) { setFlashDealSecondsRemaining(0); return }
    const tick = () => {
      const remaining = Math.max(0, Math.round((flashDeal.expiresAt - Date.now()) / 1000))
      setFlashDealSecondsRemaining(remaining)
      if (remaining === 0) setFlashDeal(null)
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [flashDeal])

  const pinProduct = useCallback((product: PinnedProduct) => {
    setPinnedProduct(product)
    broadcast({ action: 'pin', product })
  }, [broadcast])

  const unpinProduct = useCallback(() => {
    setPinnedProduct(null)
    broadcast({ action: 'unpin' })
  }, [broadcast])

  const triggerFlashSale = useCallback((product: PinnedProduct, discountPercent: number, durationSeconds: number) => {
    const expiresAt = Date.now() + durationSeconds * 1000
    const deal: FlashDeal = { product, discountPercent, expiresAt }
    setFlashDeal(deal)
    broadcast({ action: 'flash', product, discountPercent, expiresAt })
  }, [broadcast])

  return {
    pinnedProduct,
    flashDeal,
    isFlashDealActive: flashDeal !== null && flashDealSecondsRemaining > 0,
    flashDealSecondsRemaining,
    pinProduct,
    unpinProduct,
    triggerFlashSale,
  }
}
