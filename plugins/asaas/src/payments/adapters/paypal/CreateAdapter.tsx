'use client'
import { PayPalButton } from './PayPalButton'
import type { PaymentAdapter, RenderFormArgs } from '../../types'

// PayPal SVG icon (official brand mark)
const PayPalIcon = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
    <path d="M7.076 21.337H2.47a.641.641 0 0 1-.633-.74L4.944.901C5.026.382 5.474 0 5.998 0h7.46c2.57 0 4.578.543 5.69 1.81 1.01 1.15 1.304 2.42 1.012 4.287-.023.143-.047.288-.077.437-.983 5.05-4.349 6.797-8.647 6.797h-2.19c-.524 0-.968.382-1.05.9l-1.12 7.106zm14.146-14.42a3.35 3.35 0 0 0-.607-.541c-.013.076-.026.175-.041.254-.58 2.975-2.477 4.5-5.57 4.5h-1.38c-.525 0-.968.382-1.05.9l-1.045 6.625-.3 1.903a.42.42 0 0 0 .414.487h2.907c.46 0 .85-.334.92-.788l.038-.196.733-4.649.047-.256a.932.932 0 0 1 .92-.788h.58c3.753 0 6.692-1.525 7.546-5.932.36-1.847.173-3.389-.622-4.519z" />
  </svg>
)

/**
 * Creates a PaymentAdapter for PayPal.
 *
 * PayPal manages its own checkout flow externally, so:
 * - `requiresIntent` is false (no server-side intent needed up front)
 * - `verifyAndRecord` is omitted (PayPal SDK handles confirmation + webhooks)
 */
export function createPayPalAdapter(): PaymentAdapter {
  return {
    id: 'paypal',
    labelKey: 'paymentBlock.tabPayPal',
    icon: <PayPalIcon />,
    requiresIntent: false,

    // No verifyAndRecord — PayPal uses its own IPN/webhook flow.
    // Wire this up when the PayPal SDK is fully integrated.

    renderForm: (args: RenderFormArgs) => (
      <PayPalButton
        amount={args.amount}
        currency={args.currency}
        label={args.label}
        disabled={args.disabled}
        termsNode={args.termsNode}
        onSuccess={args.onSuccess}
        onError={args.onError}
        onBeforePay={args.onBeforePay}
      />
    ),
  }
}
