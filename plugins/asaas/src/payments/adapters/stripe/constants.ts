import type Stripe from 'stripe'

/**
 * Stripe API version pinned across the ASAS-Template core.
 *
 * Override at your own risk: changing this without regenerating types
 * will break webhook signature verification and SDK calls.
 */
export const STRIPE_API_VERSION = '2025-05-28.basil' as Stripe.LatestApiVersion
