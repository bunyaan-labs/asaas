import {
  applyRounding,
  fromSmallestUnit,
  toSmallestUnit,
  type RoundingMode,
} from '../../core/utils/currency'
import { formatAmount } from '../../core/utils/formatPrice'

export type { RoundingMode }

export type CurrencyConversionMode = 'manual' | 'static_rates' | 'live_api'

export type PriceUnavailableReason =
  | 'invalid_base_amount'
  | 'currency_disabled'
  | 'manual_mode_no_override'
  | 'missing_rate'

export interface ResolvePriceInput {
  /**
   * Base price amount in `baseCurrency`.
   * - When `isSmallestUnit` is `true` (the default, matching canonical `priceIn<CUR>` storage),
   *   this is an integer in the base currency's smallest unit (e.g. `2999` = £29.99).
   * - When `isSmallestUnit` is `false` (e.g. major-unit `services.price`), this is a display
   *   major-unit amount (e.g. `180` = $180.00).
   * - If omitted, `resolvePrice` reads `overrides?.[`priceIn${baseCurrency}`]` when enabled.
   */
  baseAmount?: number | null
  /**
   * Whether `baseAmount` is expressed in integer smallest units.
   * Defaults to `true` per `docs/money-contract.md` §1.
   */
  isSmallestUnit?: boolean
  /**
   * Whether `overrides` values (`priceIn<CUR>`) are expressed in integer smallest units.
   * Defaults to `true` (canonical Payload `products`/`variants` triad storage).
   */
  overridesInSmallestUnit?: boolean
  /** Base ISO 4217 currency code (e.g. `'GBP'`, `'USD'`). */
  baseCurrency: string
  /** Target ISO 4217 currency code requested by the caller/customer. */
  targetCurrency: string
  /**
   * Document or per-currency price record carrying canonical triad fields
   * (`priceIn<CUR>`, `priceIn<CUR>Enabled`, `compareAtPriceIn<CUR>`).
   */
  overrides?: Record<string, unknown> | null
  /**
   * Optional allow-list of store-enabled currencies (e.g. from `WebsiteSettings`).
   * Per `docs/money-contract.md` §3.5, disabled currencies are never offered even if
   * a rate or explicit price exists (unless `fallbackToBase` is explicitly opted in,
   * in which case the base amount is returned under the `baseCurrency` label).
   */
  enabledCurrencies?: readonly string[]
  /**
   * When `true`, requires `overrides[`priceIn${targetCurrency}Enabled`] === true` even for
   * FX conversion when triad fields are present on `overrides`. Defaults to `false` so
   * store-wide `static_rates` / `live_api` conversion works across catalog items that only
   * store a base-currency price.
   */
  strictItemEnabled?: boolean
  /** Conversion mode from `WebsiteSettings.currencyConversionMode`. Defaults to `'manual'`. */
  mode?: CurrencyConversionMode
  /**
   * Active exchange rate table where `rates[CUR]` = units of `CUR` per **1 unit of `baseCurrency`**
   * (`docs/money-contract.md` §5.1).
   */
  rates?: Record<string, number | undefined> | null
  /**
   * Multiplicative percentage markup applied **exactly once** during FX conversion:
   * `converted = baseMajor * rate * (1 + spreadPercent / 100)` (`docs/money-contract.md` §5.3).
   */
  spreadPercent?: number
  /**
   * Decimals-aware rounding strategy applied **only** to FX-converted prices,
   * never to explicit per-currency prices (`docs/money-contract.md` §6.1).
   */
  roundingMode?: RoundingMode
  /** Optional locale forwarded to `formatAmount(smallestUnitAmount, currency, locale)`. */
  locale?: string
  /**
   * Explicit policy opt-in (`docs/money-contract.md` §4 step 3) to fall back to `baseCurrency`
   * — always keeping `currency: baseCurrency`, NEVER relabelling the base amount under
   * `targetCurrency` — when `targetCurrency` cannot be resolved. Defaults to `false` so missing
   * rates or unpriced manual currencies surface `available: false` (`docs/money-contract.md` §3.4).
   */
  fallbackToBase?: boolean
  /**
   * Whether `0` is accepted as an intentional free base price (e.g. free reservations/courses).
   * Defaults to `false` so unpriced items (`0` / `null`) never silently resolve as free.
   */
  allowZero?: boolean
}

export interface ResolvePriceResult {
  /** Whether a valid price was resolved. When `false`, callers MUST NOT charge or display `amount`. */
  available: boolean
  /** Resolved price in major display units (e.g. `29.99`, `1200`, `12.345`). `0` when unavailable. */
  amount: number
  /** Resolved price in integer smallest units (e.g. `2999`, `1200`, `12345`). `0` when unavailable. */
  smallestUnitAmount: number
  /**
   * Authoritative uppercase ISO 4217 currency code of `amount` / `smallestUnitAmount`.
   * Guaranteed never to relabel a `baseCurrency` amount as `targetCurrency` (`money-contract.md` §3.3).
   */
  currency: string
  /** Canonical formatted string produced by `formatAmount`. Empty string `''` when unavailable. */
  formatted: string
  /** `true` if and only if the price was produced via FX conversion (`money-contract.md` §4). */
  isConverted: boolean
  /** Raw exchange rate (`units of target per 1 unit of base`, before spread) used for FX conversion. */
  rateUsed?: number
  /** Machine-readable reason when `available === false`. */
  unavailableReason?: PriceUnavailableReason
}

function unavailableResult(currency: string, reason: PriceUnavailableReason): ResolvePriceResult {
  return {
    available: false,
    amount: 0,
    smallestUnitAmount: 0,
    currency,
    formatted: '',
    isConverted: false,
    unavailableReason: reason,
  }
}

function buildResolvedResult(
  smallestUnitAmount: number,
  currency: string,
  locale: string | undefined,
  isConverted: boolean,
  rateUsed?: number,
): ResolvePriceResult {
  const safeSmallest = Math.round(smallestUnitAmount)
  const major = fromSmallestUnit(safeSmallest, currency)
  return {
    available: true,
    amount: major,
    smallestUnitAmount: safeSmallest,
    currency,
    formatted: formatAmount(safeSmallest, currency, locale),
    isConverted,
    ...(rateUsed !== undefined ? { rateUsed } : {}),
  }
}

/**
 * Extracts an explicit per-currency override in integer smallest units when — and only when —
 * the `money-contract.md` §3 & §4.1 `Enabled` gate is satisfied:
 * - For canonical triad objects (`priceIn<CUR>` / `priceIn<CUR>Enabled`): requires
 *   `priceIn<CUR>Enabled === true` AND `priceIn<CUR> > 0`.
 * - For plain currency maps (`{ USD: 1999 }`) with no `priceIn<CUR>` or `priceIn<CUR>Enabled` keys:
 *   accepts finite positive numeric values.
 */
function readExplicitOverrideSmallest(
  overrides: Record<string, unknown> | null | undefined,
  currencyUpper: string,
  inSmallestUnit: boolean,
  allowZero: boolean = true,
): number | null {
  if (!overrides || typeof overrides !== 'object') return null

  const triadPriceKey = `priceIn${currencyUpper}`
  const triadEnabledKey = `priceIn${currencyUpper}Enabled`
  const hasTriadKey = triadPriceKey in overrides || triadEnabledKey in overrides

  if (hasTriadKey) {
    if (overrides[triadEnabledKey] !== true) {
      return null
    }
    const raw = overrides[triadPriceKey]
    if (
      typeof raw !== 'number' ||
      !Number.isFinite(raw) ||
      raw < 0 ||
      (!allowZero && raw === 0)
    ) {
      return null
    }
    return inSmallestUnit ? Math.round(raw) : toSmallestUnit(raw, currencyUpper)
  }

  const directRaw = overrides[currencyUpper] ?? overrides[currencyUpper.toLowerCase()]
  if (
    typeof directRaw === 'number' &&
    Number.isFinite(directRaw) &&
    (directRaw > 0 || (allowZero && directRaw === 0))
  ) {
    return inSmallestUnit ? Math.round(directRaw) : toSmallestUnit(directRaw, currencyUpper)
  }

  return null
}

/**
 * Resolves the authoritative base amount in integer smallest units from `input.baseAmount`
 * or `input.overrides.priceIn<BASE>`.
 */
function readBaseSmallest(
  input: ResolvePriceInput,
  baseCurr: string,
  baseInSmallestUnit: boolean,
  overridesInSmallestUnit: boolean,
  allowZero: boolean,
): number | null {
  if (typeof input.baseAmount === 'number' && Number.isFinite(input.baseAmount)) {
    if (input.baseAmount < 0 || (!allowZero && input.baseAmount === 0)) {
      return null
    }
    return baseInSmallestUnit
      ? Math.round(input.baseAmount)
      : toSmallestUnit(input.baseAmount, baseCurr)
  }

  const overrides = input.overrides
  if (overrides && typeof overrides === 'object') {
    const enabledKey = `priceIn${baseCurr}Enabled`
    if (overrides[enabledKey] === false) {
      return null
    }
    const raw = overrides[`priceIn${baseCurr}`] ?? overrides[baseCurr]
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      if (raw < 0 || (!allowZero && raw === 0 && overrides[enabledKey] !== true)) {
        return null
      }
      return overridesInSmallestUnit ? Math.round(raw) : toSmallestUnit(raw, baseCurr)
    }
  }

  return null
}

/**
 * Resolves an item's price into `targetCurrency` following `docs/money-contract.md` §3–§7:
 *
 * 1. Store/item `Enabled` gate (§3.5)
 * 2. Base currency identity when `target === base` (§4.3, §5.2)
 * 3. Mode resolution precedence:
 *    a) `mode === 'manual'` ("Fixed Price Per Currency"):
 *       Requires explicit per-currency price (`priceIn<target>Enabled === true` and `priceIn<target> > 0`).
 *       No automated conversion or rate fallback is performed. If unpriced, returns unavailable.
 *    b) `mode === 'static_rates'` | `'live_api'`:
 *       Automated FX conversion from `baseCurrency` overrides any manual per-currency price,
 *       applying spread once (§5.3) and decimals-aware `applyRounding` (§6).
 * 4. Optional explicit base fallback (keeping `currency: baseCurr` — NEVER relabelled) or
 *    explicit `available: false` (`unavailableReason`) (§3.3, §3.4, §4.4)
 */
export function resolvePrice(input: ResolvePriceInput): ResolvePriceResult {
  const baseCurr = (input.baseCurrency || '').trim().toUpperCase()
  const targetCurr = (input.targetCurrency || '').trim().toUpperCase()
  const baseInSmallestUnit = input.isSmallestUnit ?? true
  const overridesInSmallestUnit = input.overridesInSmallestUnit ?? input.isSmallestUnit ?? true
  const mode: CurrencyConversionMode = input.mode ?? 'manual'
  const roundingMode: RoundingMode = input.roundingMode ?? 'none'
  const allowZero = input.allowZero === true

  if (!baseCurr || !targetCurr) {
    return unavailableResult(targetCurr || baseCurr || 'USD', 'invalid_base_amount')
  }

  const baseSmallest = readBaseSmallest(
    input,
    baseCurr,
    baseInSmallestUnit,
    overridesInSmallestUnit,
    allowZero,
  )

  const fallbackOrUnavailable = (reason: PriceUnavailableReason): ResolvePriceResult => {
    if (input.fallbackToBase && baseSmallest !== null) {
      // Check store allow-list on baseCurr too if provided
      if (input.enabledCurrencies && input.enabledCurrencies.length > 0) {
        const normalizedAllowed = new Set(
          input.enabledCurrencies.map((c) => c.trim().toUpperCase()),
        )
        if (!normalizedAllowed.has(baseCurr)) {
          return unavailableResult(targetCurr, 'currency_disabled')
        }
      }
      return buildResolvedResult(baseSmallest, baseCurr, input.locale, false)
    }
    return unavailableResult(targetCurr, reason)
  }

  // 0. Store-level enabled currency gate (`money-contract.md` §3.5)
  if (input.enabledCurrencies && input.enabledCurrencies.length > 0) {
    const normalizedAllowed = new Set(input.enabledCurrencies.map((c) => c.trim().toUpperCase()))
    if (!normalizedAllowed.has(targetCurr)) {
      return fallbackOrUnavailable('currency_disabled')
    }
  }

  // 1. Identity short-circuit when `target === base` (`money-contract.md` §4.3 & §5.2)
  if (targetCurr === baseCurr) {
    if (baseSmallest === null) {
      return unavailableResult(baseCurr, 'invalid_base_amount')
    }
    return buildResolvedResult(baseSmallest, baseCurr, input.locale, false)
  }

  // 2. Fixed Price Per Currency mode (`manual`): strictly uses explicit per-currency price without FX fallback
  if (mode === 'manual') {
    const explicitTargetSmallest = readExplicitOverrideSmallest(
      input.overrides,
      targetCurr,
      overridesInSmallestUnit,
      allowZero,
    )
    if (explicitTargetSmallest !== null) {
      return buildResolvedResult(explicitTargetSmallest, targetCurr, input.locale, false)
    }
    return fallbackOrUnavailable('manual_mode_no_override')
  }

  // Optional strict per-item opt-in check (for static_rates / live_api)
  if (
    input.strictItemEnabled &&
    input.overrides &&
    typeof input.overrides === 'object' &&
    input.overrides[`priceIn${targetCurr}Enabled`] !== true
  ) {
    return fallbackOrUnavailable('currency_disabled')
  }

  // Validate base amount before attempting FX conversion
  if (baseSmallest === null) {
    return unavailableResult(targetCurr, 'invalid_base_amount')
  }

  // 3. Automated FX conversion (`static_rates` / `live_api`) overrides manual per-currency prices
  const rawRate = input.rates?.[targetCurr] ?? input.rates?.[targetCurr.toLowerCase()]
  if (typeof rawRate !== 'number' || !Number.isFinite(rawRate) || rawRate <= 0) {
    return fallbackOrUnavailable('missing_rate')
  }

  // Zero base amount stays zero after conversion when `allowZero: true`
  if (baseSmallest === 0) {
    return buildResolvedResult(0, targetCurr, input.locale, true, rawRate)
  }

  const baseMajor = fromSmallestUnit(baseSmallest, baseCurr)
  const spreadPercent =
    typeof input.spreadPercent === 'number' && Number.isFinite(input.spreadPercent)
      ? input.spreadPercent
      : 0
  const spreadFactor = 1 + spreadPercent / 100

  // Spread applied multiplicatively once (§5.3); rounding applied only to converted amount (§6.1)
  const convertedMajor = baseMajor * rawRate * spreadFactor
  const roundedMajor = applyRounding(convertedMajor, roundingMode, targetCurr)
  const convertedSmallest = toSmallestUnit(roundedMajor, targetCurr)

  return buildResolvedResult(convertedSmallest, targetCurr, input.locale, true, rawRate)
}
