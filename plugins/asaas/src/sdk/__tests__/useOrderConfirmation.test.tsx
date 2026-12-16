import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { mockFinalizeBookingAction, mockResolveConfirmationByPaymentIntent } = vi.hoisted(() => ({
  mockFinalizeBookingAction: vi.fn(async () => ({ success: true, reservationId: 'res_1' })),
  mockResolveConfirmationByPaymentIntent: vi.fn(async () => ({ success: false })),
}))

vi.mock('@payload-config', () => ({ default: {} }))

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('../../auth/client', () => ({
  useSession: () => ({ data: { user: { id: 'u1' } }, isPending: false }),
}))

vi.mock('../../reservations/actions/finalizeBooking.action', () => ({
  finalizeBookingAction: mockFinalizeBookingAction,
}))

vi.mock('../../payments/adapters/stripe/verifyStripePayment', () => ({
  resolveConfirmationByPaymentIntent: mockResolveConfirmationByPaymentIntent,
}))

import { AppSettingsProvider } from '../../essentials/providers/AppSettings.provider'
import { LocaleProvider } from '../../essentials/providers/Locale.provider'
import {
  sanitizeConfirmationReference,
  useOrderConfirmation,
  type UseOrderConfirmationReturn,
} from '../hooks/useOrderConfirmation'

function ConfirmationHarness({
  options,
  onCapture,
}: {
  options?: Parameters<typeof useOrderConfirmation>[0]
  onCapture: (state: UseOrderConfirmationReturn) => void
}) {
  const state = useOrderConfirmation(options)
  onCapture(state)
  return <div data-ref={state.reference} data-failed={String(state.isFailed)} />
}

describe('useOrderConfirmation()', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('sanitizes Stripe PaymentIntent/Session IDs without leaking internal IDs', () => {
    expect(sanitizeConfirmationReference('pi_3Q9xAbCdEfGh1234', null)).toBe('EFGH1234')
    expect(sanitizeConfirmationReference('cs_test_a1b2c3d4', 'ORD-1024')).toBe('ORD-1024')
    expect(sanitizeConfirmationReference(null)).toBe('CONFIRMED')
  })

  it('detects failed query params and booking mode cleanly', () => {
    let failedState: UseOrderConfirmationReturn | null = null
    renderToStaticMarkup(
      <AppSettingsProvider settings={{ siteName: 'Demo' }}>
        <LocaleProvider initialLocale="en" initialCurrency="USD">
          <ConfirmationHarness
            options={{
              clearCartOnMount: false,
              searchParams: { status: 'failed', error: 'card_declined' },
            }}
            onCapture={(s) => {
              failedState = s
            }}
          />
        </LocaleProvider>
      </AppSettingsProvider>,
    )

    expect(failedState).not.toBeNull()
    expect(failedState!.isFailed).toBe(true)
    expect(failedState!.errorReason).toBe('card_declined')

    let bookingState: UseOrderConfirmationReturn | null = null
    renderToStaticMarkup(
      <AppSettingsProvider settings={{ siteName: 'Demo' }}>
        <LocaleProvider initialLocale="en" initialCurrency="USD">
          <ConfirmationHarness
            options={{
              clearCartOnMount: false,
              searchParams: { type: 'booking', id: 'res_88' },
            }}
            onCapture={(s) => {
              bookingState = s
            }}
          />
        </LocaleProvider>
      </AppSettingsProvider>,
    )

    expect(bookingState!.isFailed).toBe(false)
    expect(bookingState!.isBooking).toBe(true)
  })
})
