import type { Payload } from 'payload'
import type { RoundingMode } from '../../core/utils/currency'
import type { CurrencyConversionMode } from '../currency/resolvePrice'

/**
 * Discriminator tag identifying the domain kind of a {@link PayableItem}.
 * Open string union so downstream apps can introduce custom item types
 * (e.g. `'course'`, `'membership'`, `'event-pass'`) with full autocomplete.
 */
export type PayableItemType =
  'product' | 'service' | 'course' | 'ticket' | 'subscription' | 'donation' | (string & {})

/**
 * Canonical polymorphic checkout line-item contract across `@bunyaan/asaas`.
 *
 * Money invariants (governed by `docs/money-contract.md`):
 * - `unitAmount` and `compareAtAmount` are ALWAYS integer **smallest currency units**
 *   (e.g. `2999` cents for `$29.99`, `18000` halalah for `180.00 SAR`, `12345` fils for `12.345 KWD`).
 * - `currency` is ALWAYS an **uppercase ISO 4217** code (`'USD'`, `'SAR'`, `'KWD'`, `'JPY'`).
 */
export interface PayableItem {
  /** Source document ID in `collection` */
  id: string
  /** Payload collection slug (e.g. `'products'`, `'services'`, `'courses'`) */
  collection: string
  /** Semantic item category */
  type: PayableItemType
  /** Customer-facing line-item title */
  title: string
  /** Optional variant/option/deposit subtitle */
  subtitle?: string
  /** Optional thumbnail URL for cart/checkout summaries */
  imageUrl?: string | null
  /** Authoritative unit price to charge now in integer smallest currency units */
  unitAmount: number
  /** Optional strikethrough / list unit price in integer smallest currency units */
  compareAtAmount?: number | null
  /** Uppercase ISO 4217 currency code */
  currency: string
  /** Positive integer quantity */
  quantity: number
  /** Whether this item is shippable (can be physically shipped to a delivery address) */
  shippable: boolean
  /** Whether physical shipping address & delivery rate calculation apply */
  requiresShipping: boolean
  /** Whether tax rules apply to this item */
  taxable: boolean
  /** Optional variant document ID (used by `products`) */
  variantId?: string | null
  /** Domain-specific metadata (e.g. deposit breakdown, reservation hold ID, course slug) */
  metadata?: Record<string, unknown>
}

export interface ResolvePayableItemArgs<TDoc = Record<string, any>> {
  doc: TDoc
  collectionSlug: string
  quantity: number
  targetCurrency: string
  storeCurrency: string
  conversionMode: CurrencyConversionMode
  rates?: Record<string, number | undefined> | null
  spreadPercent?: number
  roundingMode?: RoundingMode
  enabledCurrencies?: string[]
  /** Optional pre-fetched variant document (for `products`) */
  variant?: Record<string, any> | null
  /** Raw checkout item payload submitted by the caller */
  itemInput?: Record<string, any>
}

export interface PaymentSuccessContext<TDoc = Record<string, any>> {
  payload: Payload
  doc: TDoc
  item: PayableItem
  orderId?: string
  transactionId: string
  user?: Record<string, any> | null
}

export interface PaymentRefundContext<TDoc = Record<string, any>> {
  payload: Payload
  doc: TDoc
  item: PayableItem
  orderId?: string
  refundId: string
  transactionId?: string
  isFullRefund: boolean
  /** Total refunded amount on the transaction/refund event in integer smallest units */
  refundAmountInSmallestUnit: number
  /** Uppercase ISO 4217 currency code */
  currency: string
  user?: Record<string, any> | null
}

export interface PayableAvailabilityResult {
  ok: boolean
  reason?: string
}

/**
 * Registration contract enabling ANY Payload collection (built-in or user-land)
 * to participate in Asaas multi-currency checkout, server-side price validation,
 * and post-payment / post-refund lifecycle hooks.
 */
export interface PayableCollectionConfig<TDoc = Record<string, any>> {
  /** Discriminator stored on resolved {@link PayableItem}s and order line items */
  itemType: PayableItemType
  /** Document field used as display title (defaults to `'title'`, falling back to `'name'`) */
  titleField?: string
  /**
   * Optional scalar price field name for single-base-currency collections (Pattern A,
   * e.g. `'price'` on `services`). Omit when the collection uses `payableFields()`'s
   * canonical 31-currency triad (`priceIn<CUR>`, `compareAtPriceIn<CUR>`, `priceIn<CUR>Enabled`).
   */
  priceField?: string
  /**
   * Storage unit of `priceField` when `priceField` is configured.
   * - `'smallest'` (default): integer smallest units (cents / halalah / fils).
   * - `'major'`: major currency units (used by `services.price` per `money-contract.md` §2.5).
   */
  priceUnit?: 'smallest' | 'major'
  /**
   * Document field storing the base uppercase ISO 4217 currency code when `priceField` is used.
   * Defaults to `'currency'`.
   */
  currencyField?: string
  /** Static boolean or per-document predicate determining whether this item is shippable */
  shippable?: boolean | ((doc: TDoc) => boolean)
  /** Static boolean or per-document predicate determining whether shipping is required */
  requiresShipping?: boolean | ((doc: TDoc) => boolean)
  /** Static boolean or per-document predicate determining whether tax rules apply */
  taxable?: boolean | ((doc: TDoc) => boolean)
  /** Server-side availability / stock / capacity check run during checkout validation */
  validateAvailability?: (
    doc: TDoc,
    quantity: number,
    user?: any,
    context?: { variant?: Record<string, any> | null },
  ) => Promise<PayableAvailabilityResult> | PayableAvailabilityResult
  /** Optional custom adapter overriding the default triad / `priceField` resolver */
  resolvePayableItem?: (args: ResolvePayableItemArgs<TDoc>) => Promise<PayableItem> | PayableItem
  /** Post-payment fulfillment hook (e.g. decrement stock, confirm reservation, enroll student) */
  onPaymentSuccess?: (ctx: PaymentSuccessContext<TDoc>) => Promise<void> | void
  /** Post-refund reversal hook (e.g. restock inventory, cancel booking, revoke enrollment) */
  onPaymentRefunded?: (ctx: PaymentRefundContext<TDoc>) => Promise<void> | void
}

/**
 * Top-level `payable` option accepted by `asaasPlugin({ payable: { collections: { ... } } })`.
 */
export interface AsaasPayableOptions {
  collections?: Record<string, PayableCollectionConfig<any>>
}
