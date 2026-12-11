import { describe, expect, it } from 'vitest'
import {
  computeServiceBookingPricing,
  getBookingPaymentStatusLabel,
  hasAnyPositiveServicePrice,
  normalizeServicePaymentMode,
  resolveEffectiveReservationPaymentStatus,
} from './servicePayment'

describe('servicePayment utilities', () => {
  describe('hasAnyPositiveServicePrice & normalizeServicePaymentMode', () => {
    it('supports all 4 explicit modes directly', () => {
      expect(normalizeServicePaymentMode({ paymentRequirement: 'free', priceInUSD: 12000 })).toBe(
        'free',
      )
      expect(
        normalizeServicePaymentMode({ paymentRequirement: 'pay_on_arrival', priceInUSD: 12000 }),
      ).toBe('pay_on_arrival')
      expect(
        normalizeServicePaymentMode({ paymentRequirement: 'deposit', priceInUSD: 12000 }),
      ).toBe('deposit')
      expect(normalizeServicePaymentMode({ paymentRequirement: 'full', priceInUSD: 12000 })).toBe(
        'full',
      )
    })

    it('normalizes legacy none into free (when $0) or pay_on_arrival (when priced > 0)', () => {
      expect(normalizeServicePaymentMode({ paymentRequirement: 'none', priceInUSD: 0 })).toBe(
        'free',
      )
      expect(
        normalizeServicePaymentMode({
          paymentRequirement: 'none',
          priceInUSD: 12000,
          priceInUSDEnabled: false,
        }),
      ).toBe('free')
      expect(
        normalizeServicePaymentMode({
          paymentRequirement: 'none',
          priceInUSD: 12000,
          priceInUSDEnabled: true,
        }),
      ).toBe('pay_on_arrival')
      expect(hasAnyPositiveServicePrice({ priceInSAR: 5000 })).toBe(true)
    })
  })

  describe('computeServiceBookingPricing', () => {
    it('treats explicit free services as $0 free across any currency without requiring prices', () => {
      const result = computeServiceBookingPricing({
        service: { id: 's1', paymentRequirement: 'free', priceInUSD: 12000 },
        activeCurrency: 'SAR',
        resolvePrice: () => ({ available: false, amount: 0, amountSmallest: 0, currency: 'SAR' }),
      })

      expect(result).toMatchObject({
        mode: 'free',
        isFree: true,
        isPayOnArrival: false,
        requiresOnlineCheckout: false,
        currencyAvailable: true,
        fullPrice: 0,
        depositAmount: 0,
        balanceDue: 0,
      })
    })

    it('computes pay_on_arrival with full price due on arrival and $0 due online', () => {
      const result = computeServiceBookingPricing({
        service: {
          id: 's2',
          paymentRequirement: 'pay_on_arrival',
          priceInUSD: 12000,
          priceInUSDEnabled: true,
        },
        activeCurrency: 'USD',
        resolvePrice: () => ({
          available: true,
          amount: 120,
          amountSmallest: 12000,
          currency: 'USD',
        }),
      })

      expect(result).toMatchObject({
        mode: 'pay_on_arrival',
        isFree: false,
        isPayOnArrival: true,
        isDeposit: false,
        requiresOnlineCheckout: false,
        currencyAvailable: true,
        fullPrice: 120,
        fullPriceSmallest: 12000,
        depositAmount: 0,
        depositAmountSmallest: 0,
        balanceDue: 120,
        balanceDueSmallest: 12000,
      })
    })

    it('blocks pay_on_arrival when active currency has no price configured', () => {
      const result = computeServiceBookingPricing({
        service: {
          id: 's2',
          paymentRequirement: 'pay_on_arrival',
          priceInUSD: 12000,
          priceInUSDEnabled: true,
        },
        activeCurrency: 'SAR',
        resolvePrice: () => ({
          available: false,
          amount: 0,
          amountSmallest: 0,
          currency: 'SAR',
        }),
      })

      expect(result.currencyAvailable).toBe(false)
      expect(result.isFree).toBe(false)
      expect(result.isPayOnArrival).toBe(true)
    })

    it('computes percentage and fixed deposits with remaining balance due on arrival', () => {
      const pctRes = computeServiceBookingPricing({
        service: {
          id: 's3',
          paymentRequirement: 'deposit',
          depositType: 'percentage',
          depositAmount: 25,
          priceInUSD: 12000,
        },
        activeCurrency: 'USD',
        resolvePrice: () => ({
          available: true,
          amount: 120,
          amountSmallest: 12000,
          currency: 'USD',
        }),
      })

      expect(pctRes).toMatchObject({
        mode: 'deposit',
        isDeposit: true,
        requiresOnlineCheckout: true,
        fullPrice: 120,
        depositAmount: 30,
        depositAmountSmallest: 3000,
        balanceDue: 90,
        balanceDueSmallest: 9000,
        depositPercent: 25,
      })

      const fixedRes = computeServiceBookingPricing({
        service: {
          id: 's4',
          paymentRequirement: 'deposit',
          depositType: 'fixed',
          depositAmount: 4000,
          priceInUSD: 15000,
        },
        activeCurrency: 'USD',
        resolvePrice: (itemOrAmt: unknown) => {
          if (typeof itemOrAmt === 'number') {
            return {
              available: true,
              amount: itemOrAmt / 100,
              amountSmallest: itemOrAmt,
              currency: 'USD',
            }
          }
          return { available: true, amount: 150, amountSmallest: 15000, currency: 'USD' }
        },
      })

      expect(fixedRes).toMatchObject({
        mode: 'deposit',
        isDeposit: true,
        requiresOnlineCheckout: true,
        fullPrice: 150,
        depositAmount: 40,
        depositAmountSmallest: 4000,
        balanceDue: 110,
        balanceDueSmallest: 11000,
      })
    })
  })

  describe('reservation payment status labels', () => {
    it('distinguishes free from pay_on_arrival and localizes all statuses in EN/AR', () => {
      expect(resolveEffectiveReservationPaymentStatus({ paymentStatus: 'free' })).toBe('free')
      expect(
        resolveEffectiveReservationPaymentStatus({
          paymentStatus: 'unpaid',
          amountPaid: 0,
          remainingBalance: 0,
        }),
      ).toBe('free')
      expect(
        resolveEffectiveReservationPaymentStatus({
          paymentStatus: 'unpaid',
          amountPaid: 0,
          remainingBalance: 120,
        }),
      ).toBe('unpaid')

      expect(getBookingPaymentStatusLabel('free', 'en')).toBe('Free (No Charge)')
      expect(getBookingPaymentStatusLabel('free', 'ar')).toBe('مجاني (بدون رسوم)')
      expect(
        getBookingPaymentStatusLabel('unpaid', 'en', { amountPaid: 0, remainingBalance: 120 }),
      ).toBe('Pay on Arrival')
      expect(
        getBookingPaymentStatusLabel('unpaid', 'ar', { amountPaid: 0, remainingBalance: 120 }),
      ).toBe('الدفع عند الحضور')
      expect(getBookingPaymentStatusLabel('deposit_paid', 'ar')).toBe('تم دفع العربون')
      expect(getBookingPaymentStatusLabel('fully_paid', 'en')).toBe('Fully Paid')
    })
  })
})
