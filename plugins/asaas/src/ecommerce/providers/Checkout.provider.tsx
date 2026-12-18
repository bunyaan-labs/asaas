'use client'

import React, { createContext, useCallback, useContext, useMemo, useState } from 'react'
import type {
  AppliedCoupon,
  AppliedVoucher,
  CheckoutData,
  CheckoutItem,
  CheckoutTax,
  PaymentSuccessData,
} from '@/payments'

export interface CheckoutContextType {
  checkoutData: CheckoutData | null
  cartItems: CheckoutItem[] | null
  subtotal: number
  /** Applied coupon metadata (single coupon per order) */
  appliedCoupon: AppliedCoupon | null
  /** Discount amount from coupon in smallest currency units (clamped to subtotal) */
  discountAmount: number
  /** Applied voucher/gift card metadata */
  appliedVoucher: AppliedVoucher | null
  /** Discount amount from voucher in smallest currency units */
  voucherDiscountAmount: number
  /** Total discount (coupon + voucher) */
  totalDiscountAmount: number
  /** Subtotal after applying all discounts (before tax and shipping) */
  discountedSubtotal: number
  /** Total tax amount derived from all Tax rules applied to discountedSubtotal */
  taxAmount: number
  /** Final amount to charge = discountedSubtotal + taxAmount */
  total: number
  /** Individual tax breakdown (label + computed amount) */
  taxBreakdown: { id: string; label: string; percent: number; amount: number }[]

  /** Add items to the cart */
  addToCart: (items: CheckoutItem[]) => void
  /** Replace all items in the checkout cart */
  replaceCartItems: (items: CheckoutItem[]) => void
  /** Set checkout data before navigating to /checkout */
  startCheckout: (data: CheckoutData) => void
  /** Apply a validated coupon to the checkout session */
  applyCoupon: (coupon: AppliedCoupon) => void
  /** Remove the currently applied coupon */
  removeCoupon: () => void
  /** Apply a validated voucher to the checkout session */
  applyVoucher: (voucher: AppliedVoucher) => void
  /** Remove the currently applied voucher */
  removeVoucher: () => void
  /** Reset after successful payment or when the user cancels */
  clearCart: () => void

  /** The data to show on the confirmation page after success */
  successData: PaymentSuccessData | null
  /** Set the success data before redirecting to confirmation */
  setSuccessData: (data: PaymentSuccessData | null) => void
}

const CheckoutContext = createContext<CheckoutContextType | null>(null)

export const CheckoutProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [cartItems, setCartItems] = useState<CheckoutItem[] | null>(null)
  const [checkoutData, setCheckoutData] = useState<CheckoutData | null>(null)
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null)
  const [appliedVoucher, setAppliedVoucher] = useState<AppliedVoucher | null>(null)

  const [successData, setSuccessData] = useState<PaymentSuccessData | null>(null)

  const addToCart = useCallback((incomingItems: CheckoutItem[]) => {
    setCartItems((prevItems) => [...(prevItems ?? []), ...incomingItems])
  }, [])

  const replaceCartItems = useCallback((incomingItems: CheckoutItem[]) => {
    setCartItems(incomingItems)
  }, [])

  const startCheckout = useCallback((incoming: CheckoutData) => {
    setCheckoutData({ ...incoming })
  }, [])

  const applyCouponFn = useCallback((coupon: AppliedCoupon) => {
    setAppliedCoupon(coupon)
  }, [])

  const removeCoupon = useCallback(() => {
    setAppliedCoupon(null)
  }, [])

  const applyVoucherFn = useCallback((voucher: AppliedVoucher) => {
    setAppliedVoucher(voucher)
  }, [])

  const removeVoucher = useCallback(() => {
    setAppliedVoucher(null)
  }, [])

  const clearCart = useCallback(() => {
    setCartItems(null)
    setCheckoutData(null)
    setAppliedCoupon(null)
    setAppliedVoucher(null)
  }, [])

  const subtotal = useMemo(
    () => (cartItems ?? []).reduce((sum, item: CheckoutItem) => sum + item.price, 0),
    [cartItems],
  )

  const discountAmount = useMemo(() => {
    if (!appliedCoupon) return 0
    const raw = Number(appliedCoupon.discountAmount) || 0
    return Math.min(subtotal, Math.max(0, Math.round(raw)))
  }, [appliedCoupon, subtotal])

  const voucherDiscountAmount = useMemo(() => {
    if (!appliedVoucher) return 0
    const raw = Number(appliedVoucher.appliedAmount) || 0
    // Voucher applies to subtotal after coupon (if coupon first) or directly to subtotal
    // For now, we apply voucher to remaining after coupon
    const remainingAfterCoupon = Math.max(0, subtotal - discountAmount)
    return Math.min(remainingAfterCoupon, Math.max(0, Math.round(raw)))
  }, [appliedVoucher, subtotal, discountAmount])

  const totalDiscountAmount = useMemo(
    () => discountAmount + voucherDiscountAmount,
    [discountAmount, voucherDiscountAmount],
  )

  const discountedSubtotal = useMemo(
    () => Math.max(0, subtotal - totalDiscountAmount),
    [subtotal, totalDiscountAmount],
  )

  const taxBreakdown = useMemo(
    () =>
      (checkoutData?.taxes ?? []).map((tax: CheckoutTax) => ({
        id: tax.id,
        label: tax.label,
        percent: tax.percent,
        amount: Math.round(discountedSubtotal * (tax.percent / 100)),
      })),
    [checkoutData, discountedSubtotal],
  )

  const taxAmount = useMemo(
    () => taxBreakdown.reduce((sum: number, t: any) => sum + t.amount, 0),
    [taxBreakdown],
  )

  const total = discountedSubtotal + taxAmount

  const value = useMemo<CheckoutContextType>(
    () => ({
      checkoutData,
      cartItems,
      subtotal,
      appliedCoupon,
      discountAmount,
      appliedVoucher,
      voucherDiscountAmount,
      totalDiscountAmount,
      discountedSubtotal,
      taxAmount,
      total,
      taxBreakdown,
      addToCart,
      replaceCartItems,
      startCheckout,
      applyCoupon: applyCouponFn,
      removeCoupon,
      applyVoucher: applyVoucherFn,
      removeVoucher,
      clearCart,
      successData,
      setSuccessData,
    }),
    [
      checkoutData,
      cartItems,
      subtotal,
      appliedCoupon,
      discountAmount,
      appliedVoucher,
      voucherDiscountAmount,
      totalDiscountAmount,
      discountedSubtotal,
      taxAmount,
      total,
      taxBreakdown,
      addToCart,
      replaceCartItems,
      startCheckout,
      applyCouponFn,
      removeCoupon,
      applyVoucherFn,
      removeVoucher,
      clearCart,
      successData,
      setSuccessData,
    ],
  )

  return <CheckoutContext.Provider value={value}>{children}</CheckoutContext.Provider>
}

export const useOptionalCheckout = (): CheckoutContextType | null => useContext(CheckoutContext)

export const useCheckout = (): CheckoutContextType => {
  const ctx = useContext(CheckoutContext)
  if (!ctx) {
    throw new Error('[useCheckout] Must be used inside <CheckoutProvider>')
  }
  return ctx
}
