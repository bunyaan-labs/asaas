'use client'
import type { PaymentAdapter, RenderFormArgs } from '../../types'
import { MollieButton } from './MollieButton'

const MollieIcon = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14.5v-9l6 4.5-6 4.5z" />
  </svg>
)

export function createMollieAdapter(): PaymentAdapter {
  return {
    id: 'mollie',
    labelKey: 'paymentBlock.tabMollie',
    icon: <MollieIcon />,
    requiresIntent: false,
    renderForm: (args: RenderFormArgs) => (
      <MollieButton
        amount={args.amount}
        currency={args.currency}
        label={args.label}
        disabled={args.disabled}
        termsNode={args.termsNode}
        isSubscription={args.isSubscription}
        onBeforePay={args.onBeforePay}
      />
    ),
  }
}
