/**
 * Core collection slugs and globals used by the ASAS-Template payment layer.
 *
 * These strings are referenced by Core (asaas/) files. If you rename a
 * collection in your fork, you have two options:
 *
 * 1. (Recommended) Keep the original slugs so upstream updates apply cleanly.
 * 2. Override at runtime by mutating the exported object BEFORE the Payload
 *    config is initialised. For example in `src/payload.config.ts`:
 *
 *    ```ts
 *    import { ASAAS_SLUGS } from './payment/adapters/asaas/constants'
 *    ASAAS_SLUGS.transactions = 'orders'  // rename "transactions" → "orders"
 *    ```
 *
 * The mutability is intentional and is the only way Core can stay decoupled
 * from a userland collection rename.
 */

export const ASAAS_SLUGS = {
  transactions: 'transactions',
  refunds: 'refunds',
  subscriptions: 'subscriptions',
  paymentSettings: 'payment-settings',
  stripeConnectedAccounts: 'stripe-connected-accounts',
  mollieConnectedAccounts: 'mollie-connected-accounts',
} as const

export type AsaasSlug = (typeof ASAAS_SLUGS)[keyof typeof ASAAS_SLUGS]
