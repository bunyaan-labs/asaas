import type { ReactNode, JSX } from 'react'

export type {
  PayableItemType,
  PayableItem,
  ResolvePayableItemArgs,
  PaymentSuccessContext,
  PaymentRefundContext,
  PayableAvailabilityResult,
  PayableCollectionConfig,
  AsaasPayableOptions,
} from './types/payable'

/** A single line-item in the checkout (product, service, course, ticket, donation, etc.) */
export interface CheckoutItem {
  id: string
  title: string
  /** Line total in the smallest currency unit (cents, halalah, fils, yen) */
  price: number
  /** Polymorphic Payload collection slug (defaults to `'products'`) */
  collection?: string
  /** Source document ID in `collection` when `id` is a composite cart key */
  docId?: string
  /** Optional variant document ID (used by `'products'`) */
  variantId?: string | null
  /** Optional variant title / description */
  variantTitle?: string | null
  /** Optional thumbnail image URL or media object */
  thumbnail?: any
  /** Positive integer quantity (defaults to `1`) */
  quantity?: number
  /** Service upfront deposit indicator (used by `'services'`) */
  isDeposit?: boolean
  /** Optional reservation hold ID (used by `'services'`) */
  reservationId?: string
  /** Whether this line item can be physically shipped */
  shippable?: boolean
  /** Whether this line item requires physical shipping */
  requiresShipping?: boolean
  /** Shipping rule from catalog ('all' | 'custom' | 'digital' | 'excluded' | 'none') */
  shippingRule?: string | null
  /** Whether this item is sold as a recurring subscription */
  isSubscription?: boolean
  /** The billing interval for the subscription */
  subscriptionInterval?: 'month' | 'year' | 'week' | 'day'
}

/** A tax rule applied on top of the subtotal */
export interface CheckoutTax {
  id: string
  label: string
  /** Tax rate as a percentage, e.g. 15 for 15% */
  percent: number
  /** Whether this tax also applies to the shipping/delivery cost */
  appliesToShipping?: boolean
}

/** Full checkout session data — set by the caller before navigating to /checkout */
export interface CheckoutData {
  currency: string
  taxes: CheckoutTax[]
  /** Optional human-readable description shown in the payment summary */
  label?: string
  /** Whether this is a recurring subscription instead of a one-time payment */
  isSubscription?: boolean
  /** The billing interval for the subscription (default: 'month') */
  subscriptionInterval?: 'month' | 'year' | 'week' | 'day'
  /** Optional arbitrary metadata (e.g. customer email, booking details) */
  metadata?: Record<string, string>
}

export interface OrderSummaryItem {
  title: string
  quantity: number
  variantTitle?: string | null
  price?: number
}

export interface SplitOrderSummary {
  orderId: string
  orderRef: string
  orderType: 'product' | 'subscription' | 'booking'
  amount: number
  items?: OrderSummaryItem[]
  deliveryCost?: number
  taxAmount?: number
  subscriptionInterval?: string
  subscriptionKey?: string
  subscriptionId?: string
  portalUrl?: string
}

/** Data passed to the confirmation page after a successful payment */
export interface PaymentSuccessData {
  reference?: string
  /** Underlying payment gateway transaction/intent reference (e.g. "pi_..." or PayPal capture ID) */
  paymentReference?: string
  amount?: number
  currency?: string
  method?: string
  label?: string
  items?: OrderSummaryItem[]
  orderId?: string
  orderRef?: string
  orders?: SplitOrderSummary[]
  isSubscription?: boolean
  subscriptionInterval?: string
  subscriptionKey?: string
  subscriptionId?: string
  portalUrl?: string
  customerEmail?: string
}

// Supported payment providers. Admin enables/disables them from Settings.
export const PAYMENT_GATEWAYS = [
  'stripe',
  'paypal',
  'bank_transfer',
  'moneyTransfer',
  'cash',
  'mollie',
] as const
export type PaymentGateway = (typeof PAYMENT_GATEWAYS)[number]

// The actual method used within a gateway (e.g. Stripe can be card, Apple Pay, etc.)
export const PAYMENT_METHODS = [
  'card',
  'apple_pay',
  'google_pay',
  'bank',
  'cash',
  'cash_on_delivery',
  'instant_cash',
  'moneyTransfer',
  'paypal',
  'ideal',
] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

// Transaction Types
export const TRANSACTION_TYPES = ['charge', 'refund', 'withdrawal', 'payout', 'adjustment'] as const
export type TransactionType = (typeof TRANSACTION_TYPES)[number]

// Transaction Statuses
export const TRANSACTION_STATUSES = ['pending', 'completed', 'failed'] as const
export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number]

// Coupon Types
export const COUPON_TYPES = ['percentage', 'fixed'] as const
export type CouponType = (typeof COUPON_TYPES)[number]

/** Coupon applied during checkout (discountAmount in smallest currency units) */
export interface AppliedCoupon {
  code: string
  type: CouponType
  /** Raw configured value (0-100 for percentage, major currency amount for fixed) */
  value: number
  /** Calculated discount in integer smallest currency units */
  discountAmount: number
}

/** Voucher/Gift Card applied during checkout */
export interface AppliedVoucher {
  code: string
  voucherId: string
  /** Amount being applied from this voucher (smallest currency units) */
  appliedAmount: number
  /** Initial value of the voucher */
  initialValue: number
  /** Remaining balance after this application would be deducted */
  remainingBalance: number
  /** Whether this redemption will fully deplete the voucher */
  fullyRedeemed: boolean
}

/** Stripe gateway configuration stored in Settings global */
export interface StripeGatewayConfig {
  enabled: boolean
  secretKey: string
  publishableKey: string
  webhookSecret: string
}

/** PayPal gateway configuration stored in Settings global */
export interface PayPalGatewayConfig {
  enabled: boolean
  clientId: string
  clientSecret: string
}

/** Mollie gateway configuration stored in Settings global */
export interface MollieGatewayConfig {
  enabled: boolean
  apiKey: string
}

/** Bank Transfer configuration stored in Settings global */
export interface BankTransferConfig {
  enabled: boolean
  bankName: string
  accountName: string
  iban: string
  swiftCode: string
}

/** Money Transfer configuration stored in Settings global */
export interface MoneyTransferConfig {
  enabled: boolean
  receiverName: string
  instructions: string
}

/** Cash configuration stored in Settings global */
export interface CashConfig {
  enabled: boolean
  instructions: string
}

/** Tax configuration stored in Settings global */
export interface TaxConfig {
  enabled: boolean
  defaultRate: number
  label: string
  taxIncludedInPrice: boolean
}

/** Platform fee configuration stored in Settings global */
export interface PlatformFeeConfig {
  enabled: boolean
  percentage: number
  fixedAmount: number
}

/** Complete Payments section of Settings global */
export interface PaymentSettingsConfig {
  defaultCurrency: string
  stripe: StripeGatewayConfig
  paypal: PayPalGatewayConfig
  mollie: MollieGatewayConfig
  bankTransfer: BankTransferConfig
  moneyTransfer: MoneyTransferConfig
  cash: CashConfig
  tax: TaxConfig
  platformFee: PlatformFeeConfig
}

// Stripe Metadata
export interface StripePaymentMetadata {
  userId: string
  idempotencyKey: string
}

/** Params for processing a refund (full or partial) */
export interface ProcessRefundParams {
  transactionId: string
  reason?: string
  /** Amount in cents. If undefined, full refund is performed. */
  amount?: number
}

/** Params for processing a withdrawal */
export interface ProcessWithdrawalParams {
  userId: string
  amount: number
  note?: string
}

/** Common financial context passed to every adapter operation */
export interface AdapterBaseArgs {
  /** Amount in the **smallest currency unit** (e.g. cents for USD, halalah for SAR) */
  amount: number
  /** ISO 4217 currency code, e.g. "usd", "sar" */
  currency: string
  /** Human-readable description shown to the payer */
  label?: string
  /** Arbitrary key-value pairs stored on the payment intent / transaction */
  metadata?: Record<string, string>
  /** Whether this is a recurring subscription instead of a one-time payment */
  isSubscription?: boolean
  /** The billing interval for the subscription (default: 'month') */
  subscriptionInterval?: 'month' | 'year' | 'week' | 'day'
}

/** Returned by an adapter's `createIntent` — contains what the client needs to mount the payment UI */
export interface CreateIntentResult {
  success: boolean
  /** Used by Stripe Elements to mount the payment form */
  clientSecret?: string
  /** The gateway's payment reference ID (e.g. Stripe PaymentIntent ID) */
  intentId?: string
  /** Error code/message when success is false */
  error?: string
}

/** Returned by an adapter's `verifyAndRecord` — confirms the payment is genuine */
export interface VerifyResult {
  success: boolean
  /** The verified reference to surface on the confirmation page */
  reference?: string
  /** Underlying gateway transaction/intent reference (e.g. Stripe PaymentIntent ID "pi_...") */
  paymentReference?: string
  /** Human-readable order reference (e.g. "ORD-12345") */
  orderRef?: string
  /** The database Order ID in Payload CMS */
  orderId?: string
  /** Breakdown of individual orders when a mixed checkout splits regular & subscription items */
  orders?: SplitOrderSummary[]
  /** Whether this payment was for a subscription */
  isSubscription?: boolean
  /** Subscription billing interval */
  subscriptionInterval?: string
  /** Unique 32-character key generated for the subscription */
  subscriptionKey?: string
  /** The database Subscription ID in Payload CMS */
  subscriptionId?: string
  /** Ready-to-open Stripe Customer Portal URL (with subId or signed guest token) */
  portalUrl?: string
  /** Normalized customer or guest email used during payment */
  customerEmail?: string
  /** Human-readable method label (e.g. "Stripe · Visa •••• 4242") */
  methodLabel?: string
  /** Error code/message when success is false */
  error?: string
}

/** Everything `renderForm` receives to render the payment UI */
export interface RenderFormArgs extends AdapterBaseArgs {
  /** Called by the form when the payment succeeds on the client side */
  onSuccess: (reference?: string) => void
  /** Called by the form when an unrecoverable error occurs */
  onError: (error: Error) => void
  /** Optional pre-flight validation hook; return false to halt payment */
  onBeforePay?: () => Promise<boolean>
  /** When true the submit button should be disabled (e.g. terms not accepted) */
  disabled?: boolean
  /** The terms-acceptance checkbox node, rendered inside the form */
  termsNode?: ReactNode
  /** Optional redirect URL used by some adapters (Stripe return_url) */
  successUrl?: string
}

/**
 * Every payment gateway adapter must implement this interface.
 *
 * Split into three concerns:
 *  1. Identity  — id, label, icon used to build tabs
 *  2. Server    — createIntent + verifyAndRecord (never runs in the browser)
 *  3. Client    — renderForm (React component factory)
 *
 * Adding a new gateway = create a new file that satisfies this interface,
 * then register it in `registry.ts`. Nothing else changes.
 */
export interface PaymentAdapter {
  /** Unique stable key used as the tab/panel id (e.g. "stripe", "paypal") */
  readonly id: string

  /** i18n translation key for the tab label */
  readonly labelKey: string

  /** Icon rendered inside the tab button */
  readonly icon: ReactNode

  /**
   * Whether this adapter requires a server-side intent to be created
   * *before* the payment form can be displayed.
   *
   * - `true`  → e.g. Stripe (needs a `clientSecret` to mount Elements)
   * - `false` → e.g. PayPal, Bank Transfer, MoneyTransfer (form is self-contained)
   */
  readonly requiresIntent: boolean

  /**
   * [SERVER ONLY] Creates a payment intent with the upstream gateway.
   * Only required when `requiresIntent === true`.
   *
   * Must be a Server Action or called exclusively from a Server Action.
   * Never expose secretKey or any credential in the return value.
   */
  createIntent?(args: AdapterBaseArgs): Promise<CreateIntentResult>

  /**
   * [SERVER ONLY] Verifies the payment is genuine **after** the client reports
   * success, then records the transaction in Payload.
   *
   * Security contract:
   *  - Re-fetches the payment from the upstream gateway using the secret key.
   *  - Compares amount + currency against the expected values.
   *  - Returns `success: false` for any mismatch — the caller must NOT proceed.
   *
   * Adapters for manual methods (bank transfer, MoneyTransfer) can omit this
   * because there is no programmatic confirmation event.
   */
  verifyAndRecord?(reference: string, args: AdapterBaseArgs): Promise<VerifyResult>

  /**
   * [CLIENT ONLY] Returns the JSX that renders the payment form for this gateway.
   *
   * The returned element receives `onSuccess` and `onError` callbacks so the
   * parent (PaymentMethodTabs) can react without knowing anything about
   * the specific gateway.
   */
  renderForm(args: RenderFormArgs): JSX.Element
}

// ---------------------------------------------------------------------------
// Stripe — supports both Direct and Connect mode transparently.
// The publishableKey is always the PLATFORM key (from env via getPaymentSettings).
// In Connect mode the server automatically routes charges to the connected account.
// ---------------------------------------------------------------------------
export interface StripeAdapterConfig {
  enabled: boolean
  /** Platform publishable key (pk_live_... or pk_test_...) */
  publishableKey?: string | null
  /**
   * Connect mode only: connected Express account ID (acct_...).
   * Passed to Stripe.js so Elements show the merchant's branding.
   * Not a secret — safe to include in client config.
   */
  connectedAccountId?: string | null
  /** 'express' | 'connect' | 'direct' — determined server-side by getStripeContext()/getPaymentSettings() */
  mode?: 'express' | 'connect' | 'direct'
  /** True when visitor Browser IP or selected address resolves to a Stripe-prohibited country/region */
  geoBlocked?: boolean
  /** Optional ISO-2 country code detected for the visitor/address */
  geoCountry?: string | null
  // NOTE: sellerUserId is intentionally absent from this type.
  // AdapterRegistryConfig is serialised and sent to the browser as a React prop.
  // The seller/merchant identity must never travel to the client — it is resolved
  // server-side inside callStripe() on every invocation, independently of anything
  // the client sends. See stripeProxy.action.ts for the secure resolution.
}

export interface PayPalAdapterConfig {
  enabled: boolean
  clientId?: string | null
}

export interface BankTransferAdapterConfig {
  enabled: boolean
  bankName?: string | null
  accountHolderName?: string | null
  accountNumber?: string | null
  sortCode?: string | null
  bic?: string | null
  swiftCode?: string | null
}

export interface MoneyTransferAdapterConfig {
  enabled: boolean
  serviceName?: string | null
  instructions?: any
}

export interface CashAdapterConfig {
  instantCashEnabled: boolean
  cashOnDeliveryEnabled: boolean
  cashOnDeliveryInstructions?: any
  isAdmin?: boolean
}

export interface MollieAdapterConfig {
  enabled: boolean
}

export interface AdapterRegistryConfig {
  stripe: StripeAdapterConfig
  paypal: PayPalAdapterConfig
  mollie: MollieAdapterConfig
  bankTransfer: BankTransferAdapterConfig
  moneyTransfer: MoneyTransferAdapterConfig
  cash: CashAdapterConfig
}
