'use client'
import { useState, useCallback, useEffect, useContext } from 'react'
import { RoomEvent } from 'livekit-client'
import { LiveRoomContext } from '../components/primitives/LiveRoomProvider'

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

  const [pinnedProduct, setPinnedProduct] = useState<PinnedProduct | null>(null)
  const [flashDeal, setFlashDeal] = useState<FlashDeal | null>(null)
  const [flashDealSecondsRemaining, setFlashDealSecondsRemaining] = useState(0)

  const broadcast = useCallback((data: object) => {
    if (!room?.localParticipant) return
    const payload = new TextEncoder().encode(JSON.stringify({ type: 'shopping', ...data }))
    void room.localParticipant.publishData(payload, { reliable: true })
  }, [room])

  // Listen for shopping events from host
  useEffect(() => {
    if (!room) return
    const handler = (payload: Uint8Array) => {
      try {
        const data = JSON.parse(new TextDecoder().decode(payload)) as {
          type?: string
          action?: string
          product?: PinnedProduct
          discountPercent?: number
          expiresAt?: number
        }
        if (data.type !== 'shopping') return
        if (data.action === 'pin' && data.product) setPinnedProduct(data.product)
        if (data.action === 'unpin') setPinnedProduct(null)
        if (data.action === 'flash' && data.product && data.discountPercent && data.expiresAt) {
          setFlashDeal({ product: data.product, discountPercent: data.discountPercent, expiresAt: data.expiresAt })
        }
        if (data.action === 'flash_end') setFlashDeal(null)
      } catch { /* ignore */ }
    }
    room.on(RoomEvent.DataReceived, handler)
    return () => { room.off(RoomEvent.DataReceived, handler) }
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
