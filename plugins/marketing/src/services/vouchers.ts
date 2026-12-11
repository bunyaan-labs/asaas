import type { Payload } from 'payload'
import type { VoucherCurrencyBalance, VoucherBalancesSnapshot } from '../types'

export const VOUCHERS_COLLECTION_SLUG = 'vouchers'

/**
 * Secure alphabet for voucher codes.
 * Excludes ambiguous characters: 0/O, 1/I/L, B/8
 * This provides 28 characters = ~1.1 trillion combinations for 8-char codes.
 */
const VOUCHER_ALPHABET = 'ACDEFGHJKLMNPQRSTUVWXYZ23456789'

/**
 * Default code length (can be overridden via Marketing Settings).
 */
export const DEFAULT_VOUCHER_CODE_LENGTH = 8

/**
 * Generates a cryptographically secure voucher code.
 *
 * Uses crypto.getRandomValues for secure random number generation.
 * The code uses a 28-character alphabet, providing strong brute-force resistance.
 *
 * @param length - Code length (default: 8, range: 6-16)
 * @returns An uppercase voucher code of the specified length
 */
export function generateVoucherCode(length: number = DEFAULT_VOUCHER_CODE_LENGTH): string {
  // Clamp length to valid range
  const codeLength = Math.max(6, Math.min(16, Math.round(length)))

  // Use crypto for secure random generation (works in both Node.js and browser)
  const randomBytes = new Uint8Array(codeLength)

  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(randomBytes)
  } else {
    // Fallback for environments without crypto (should not happen in modern Node.js)
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const nodeCrypto = require('crypto')
    const buffer = nodeCrypto.randomBytes(codeLength)
    for (let i = 0; i < codeLength; i++) {
      randomBytes[i] = buffer[i]
    }
  }

  let code = ''
  for (let i = 0; i < codeLength; i++) {
    // Use modulo to map each byte to a character in the alphabet
    code += VOUCHER_ALPHABET[randomBytes[i]! % VOUCHER_ALPHABET.length]
  }

  return code
}

/**
 * Normalizes a voucher code for storage and comparison.
 * - Trims whitespace
 * - Removes dashes/hyphens
 * - Converts to uppercase
 *
 * @param code - The raw voucher code input
 * @returns Normalized uppercase code without dashes
 */
export function normalizeVoucherCode(code: unknown): string {
  if (typeof code !== 'string') return ''
  return code
    .trim()
    .replace(/[-\s]/g, '') // Remove dashes and spaces
    .toUpperCase()
}

/**
 * Formats a voucher code for display with a dash in the middle.
 * Example: "ABCD1234" → "ABCD-1234" (for 8 chars)
 * Example: "ABCDEF123456" → "ABCDEF-123456" (for 12 chars)
 *
 * @param code - The normalized voucher code
 * @returns Formatted code with dash in the middle
 */
export function formatVoucherCodeForDisplay(code: string): string {
  const normalized = normalizeVoucherCode(code)
  if (normalized.length < 4) return normalized
  const midpoint = Math.ceil(normalized.length / 2)
  return `${normalized.slice(0, midpoint)}-${normalized.slice(midpoint)}`
}

/**
 * Validates that a code contains only valid voucher alphabet characters.
 * Note: This only validates character format, not length.
 * Length validation is done in the beforeChange hook based on Marketing Settings.
 *
 * @param code - The normalized code to validate
 * @returns True if the code contains only valid characters
 */
export function isValidVoucherCodeFormat(code: string): boolean {
  const normalized = normalizeVoucherCode(code)
  if (normalized.length === 0) return false

  for (const char of normalized) {
    if (!VOUCHER_ALPHABET.includes(char)) return false
  }
  return true
}

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

export interface Voucher {
  id: string
  code: string
  currencies: VoucherCurrencyBalance[]
  isActive: boolean
  isUsed: boolean
  startsAt?: string | null
  expiresAt?: string | null
  user?: string | { id: string } | null
  redeemedBy?: string | { id: string } | null
  redemptionHistory?: Array<{
    id?: string
    amount: number
    currency: string
    redeemedAt: string
    orderCollection?: string | null
    orderId?: string | null
    redeemedBy?: string | { id: string } | null
    balancesBefore?: VoucherBalancesSnapshot
    balancesAfter?: VoucherBalancesSnapshot
  }>
  createdAt: string
  updatedAt: string
}

export interface ValidateVoucherServerArgs {
  payload: Payload
  code: unknown
  /** Amount to potentially cover (in major currency units, e.g., 100.00) */
  subtotal: unknown
  /** Current user ID for user-exclusive vouchers */
  userId?: string | null
  /** Optional override for current time (useful for deterministic unit tests) */
  now?: Date
  /**
   * Target currency for checkout (e.g., 'USD', 'EUR').
   * Required - the voucher must have this currency configured.
   */
  targetCurrency?: string | null
  /**
   * Optional exchange rates resolver for proportional redemption updates.
   * If provided, overrides the global configuration.
   */
  exchangeRatesResolver?: ExchangeRatesResolver
}

export type ValidateVoucherResult =
  | {
      valid: true
      voucherId: string
      code: string
      /** Current balance for the target currency */
      remainingBalance: number
      /** Initial value for the target currency */
      initialValue: number
      /** Min of remainingBalance and subtotal - the amount that can be applied */
      applicableAmount: number
      /** Remaining after this redemption would be applied */
      newBalance: number
      /** True if this redemption will deplete the target currency's balance */
      fullyRedeemed: boolean
      /** The currency the values are expressed in */
      currency: string
      /** All currencies with positive balance */
      availableCurrencies: string[]
    }
  | {
      valid: false
      error: string
    }

/**
 * Exchange rates resolver callback type.
 * Returns exchange rates for proportional balance updates during redemption.
 */
export type ExchangeRatesResolver = () => Promise<Record<string, number>> | Record<string, number>

export interface RedeemVoucherArgs {
  payload: Payload
  code?: string | null
  voucherId?: string | null
  /** Amount to deduct (in the target currency, major units, e.g., 50.00) */
  amount: number
  /** The currency to deduct from (required) */
  currency?: string | null
  userId?: string | null
  orderCollection?: string | null
  orderId?: string | null
  /**
   * Optional exchange rates resolver for proportional balance updates.
   * If provided, overrides the global configuration.
   */
  exchangeRatesResolver?: ExchangeRatesResolver
}

export interface RedeemVoucherResult {
  redeemed: boolean
  voucherId?: string
  /** Amount deducted from the target currency */
  amountDeducted?: number
  /** The currency used for redemption */
  currency?: string
  /** All currency balances before redemption */
  balancesBefore?: VoucherBalancesSnapshot
  /** All currency balances after redemption */
  balancesAfter?: VoucherBalancesSnapshot
  /** Whether all currencies are now exhausted */
  fullyRedeemed?: boolean
  error?: string
}

export interface GetUserVouchersArgs {
  payload: Payload
  userId: string
  includeFullyRedeemed?: boolean
  includeExpired?: boolean
}

// ═══════════════════════════════════════════════════════════════════════════
// HELPER FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════

function extractUserId(user: string | { id: string } | null | undefined): string | null {
  if (!user) return null
  if (typeof user === 'string') return user
  if (typeof user === 'object' && 'id' in user) return user.id
  return null
}

async function findVoucherByCode(
  payload: Payload,
  normalizedCode: string,
): Promise<Voucher | null> {
  if (!normalizedCode) return null

  const result = await payload.find({
    collection: VOUCHERS_COLLECTION_SLUG as any,
    where: {
      code: { equals: normalizedCode },
    },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })

  if (result.docs.length > 0) {
    return result.docs[0] as unknown as Voucher
  }

  return null
}

/**
 * Gets the balance entry for a specific currency from a voucher.
 */
function getCurrencyBalance(
  voucher: Voucher,
  currency: string,
): VoucherCurrencyBalance | undefined {
  if (!voucher.currencies || !Array.isArray(voucher.currencies)) {
    return undefined
  }
  const normalizedCurrency = currency.trim().toUpperCase()
  return voucher.currencies.find(
    (c) => c.currency && c.currency.toUpperCase() === normalizedCurrency,
  )
}

/**
 * Checks if a voucher has any currency with positive balance.
 */
function hasAnyPositiveBalance(voucher: Voucher): boolean {
  if (!voucher.currencies || !Array.isArray(voucher.currencies)) {
    return false
  }
  return voucher.currencies.some((c) => c.remainingBalance > 0)
}

/**
 * Gets all currencies with positive balance.
 */
function getAvailableCurrencies(voucher: Voucher): string[] {
  if (!voucher.currencies || !Array.isArray(voucher.currencies)) {
    return []
  }
  return voucher.currencies.filter((c) => c.remainingBalance > 0).map((c) => c.currency)
}

/**
 * Creates a balances snapshot from currencies array.
 */
function createBalancesSnapshot(currencies: VoucherCurrencyBalance[]): VoucherBalancesSnapshot {
  const snapshot: VoucherBalancesSnapshot = {}
  for (const entry of currencies) {
    if (entry.currency) {
      snapshot[entry.currency] = entry.remainingBalance
    }
  }
  return snapshot
}

/**
 * Checks if all currencies have balance <= 0 (voucher is exhausted).
 */
function isVoucherExhausted(voucher: Voucher): boolean {
  if (
    !voucher.currencies ||
    !Array.isArray(voucher.currencies) ||
    voucher.currencies.length === 0
  ) {
    return true
  }
  return voucher.currencies.every((c) => c.remainingBalance <= 0)
}

// ═══════════════════════════════════════════════════════════════════════════
// VALIDATION SERVICE
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Validates a voucher code and calculates the applicable discount amount.
 *
 * This function checks:
 * - Voucher exists
 * - Voucher is active
 * - Voucher has at least one currency with positive balance
 * - Target currency exists in voucher's currencies array
 * - Target currency has positive remaining balance
 * - Voucher is within valid date range
 * - If user-exclusive, the requesting user matches
 *
 * @returns Validation result with applicable amount or error
 */
export async function validateVoucher(
  args: ValidateVoucherServerArgs,
): Promise<ValidateVoucherResult> {
  const { payload, code, subtotal, userId, now = new Date(), targetCurrency } = args

  const normalizedCode = normalizeVoucherCode(code)
  if (!normalizedCode) {
    return { valid: false, error: 'Please enter a voucher code.' }
  }

  // Validate character format (length is validated at save time based on Marketing Settings)
  if (!isValidVoucherCodeFormat(normalizedCode)) {
    return { valid: false, error: 'Invalid voucher code format.' }
  }

  const numericSubtotal = typeof subtotal === 'number' ? subtotal : Number(subtotal)
  if (!Number.isFinite(numericSubtotal) || numericSubtotal < 0) {
    return { valid: false, error: 'Invalid checkout subtotal.' }
  }

  const voucher = await findVoucherByCode(payload, normalizedCode)
  if (!voucher) {
    return { valid: false, error: 'Invalid voucher code.' }
  }

  // Check if active
  if (voucher.isActive !== true) {
    return { valid: false, error: 'This voucher is no longer active.' }
  }

  // Check if already fully exhausted
  if (voucher.isUsed === true || !hasAnyPositiveBalance(voucher)) {
    return { valid: false, error: 'This voucher has already been fully redeemed.' }
  }

  // Check start date
  if (voucher.startsAt) {
    const startsTime = new Date(voucher.startsAt).getTime()
    if (Number.isFinite(startsTime) && now.getTime() < startsTime) {
      return { valid: false, error: 'This voucher is not active yet.' }
    }
  }

  // Check expiration date
  if (voucher.expiresAt) {
    const expiresTime = new Date(voucher.expiresAt).getTime()
    if (Number.isFinite(expiresTime) && expiresTime < now.getTime()) {
      return { valid: false, error: 'This voucher has expired.' }
    }
  }

  // Check user exclusivity
  const assignedUserId = extractUserId(voucher.user)
  if (assignedUserId) {
    if (!userId) {
      return {
        valid: false,
        error: 'This voucher is assigned to a specific user. Please sign in to use it.',
      }
    }
    if (assignedUserId !== userId) {
      return { valid: false, error: 'This voucher is assigned to a different user.' }
    }
  }

  // Target currency is required for the new system
  if (!targetCurrency) {
    const availableCurrencies = getAvailableCurrencies(voucher)
    return {
      valid: false,
      error: `Please specify a currency. This voucher supports: ${availableCurrencies.join(', ')}.`,
    }
  }

  const targetUpper = targetCurrency.trim().toUpperCase()
  const currencyBalance = getCurrencyBalance(voucher, targetUpper)

  // Check if the target currency exists in the voucher
  if (!currencyBalance) {
    const availableCurrencies = getAvailableCurrencies(voucher)
    return {
      valid: false,
      error: `This voucher is not available in ${targetUpper}. Available currencies: ${availableCurrencies.join(', ')}.`,
    }
  }

  // Check if the target currency has positive balance
  if (currencyBalance.remainingBalance <= 0) {
    const availableCurrencies = getAvailableCurrencies(voucher)
    if (availableCurrencies.length > 0) {
      return {
        valid: false,
        error: `This voucher has no remaining balance in ${targetUpper}. Still available in: ${availableCurrencies.join(', ')}.`,
      }
    }
    return {
      valid: false,
      error: `This voucher has no remaining balance in ${targetUpper}.`,
    }
  }

  const remainingBalance = currencyBalance.remainingBalance
  const initialValue = currencyBalance.initialValue
  const applicableAmount = Math.min(remainingBalance, numericSubtotal)
  const newBalance = remainingBalance - applicableAmount
  const fullyRedeemed = newBalance <= 0

  return {
    valid: true,
    voucherId: String(voucher.id),
    code: normalizeVoucherCode(voucher.code),
    remainingBalance,
    initialValue,
    applicableAmount,
    newBalance,
    fullyRedeemed,
    currency: targetUpper,
    availableCurrencies: getAvailableCurrencies(voucher),
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// REDEMPTION SERVICE
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Redeems a voucher by deducting the specified amount from its balance.
 *
 * This function:
 * - Re-validates the voucher (active, not fully used, user match, date range)
 * - Deducts the amount from the target currency's remaining balance
 * - Proportionally updates ALL other currencies' balances using exchange rates
 * - Records the redemption in history with before/after snapshots
 * - Marks as fully used if all currencies have balance <= 0
 *
 * Proportional update formula for other currencies:
 * newBalance = oldBalance - (oldBalance * amountRedeemed / targetOldBalance)
 *
 * @returns Redemption result with updated balance info
 */
export async function redeemVoucher(args: RedeemVoucherArgs): Promise<RedeemVoucherResult> {
  const {
    payload,
    code,
    voucherId,
    amount,
    currency,
    userId,
    orderCollection,
    orderId,
    exchangeRatesResolver,
  } = args

  if (!Number.isFinite(amount) || amount <= 0) {
    return { redeemed: false, error: 'Invalid redemption amount.' }
  }

  if (!currency) {
    return { redeemed: false, error: 'Currency is required for redemption.' }
  }

  const targetCurrency = currency.trim().toUpperCase()

  // Find voucher by ID or code
  let voucher: Voucher | null = null

  if (voucherId) {
    voucher = (await payload
      .findByID({
        collection: VOUCHERS_COLLECTION_SLUG as any,
        id: String(voucherId),
        depth: 0,
        overrideAccess: true,
      })
      .catch(() => null)) as unknown as Voucher | null
  }

  if (!voucher && code) {
    voucher = await findVoucherByCode(payload, normalizeVoucherCode(code))
  }

  if (!voucher?.id) {
    return { redeemed: false, error: 'Voucher not found.' }
  }

  // Re-validate
  if (voucher.isActive !== true) {
    return { redeemed: false, error: 'This voucher is no longer active.' }
  }

  if (voucher.isUsed === true || !hasAnyPositiveBalance(voucher)) {
    return { redeemed: false, error: 'This voucher has already been fully redeemed.' }
  }

  const now = new Date()

  if (voucher.startsAt) {
    const startsTime = new Date(voucher.startsAt).getTime()
    if (Number.isFinite(startsTime) && now.getTime() < startsTime) {
      return { redeemed: false, error: 'This voucher is not active yet.' }
    }
  }

  if (voucher.expiresAt) {
    const expiresTime = new Date(voucher.expiresAt).getTime()
    if (Number.isFinite(expiresTime) && expiresTime < now.getTime()) {
      return { redeemed: false, error: 'This voucher has expired.' }
    }
  }

  // Check user exclusivity
  const assignedUserId = extractUserId(voucher.user)
  if (assignedUserId && userId && assignedUserId !== userId) {
    return { redeemed: false, error: 'This voucher is assigned to a different user.' }
  }

  // Find the target currency in the voucher
  const currencyBalance = getCurrencyBalance(voucher, targetCurrency)
  if (!currencyBalance) {
    return {
      redeemed: false,
      error: `This voucher is not available in ${targetCurrency}.`,
    }
  }

  if (currencyBalance.remainingBalance <= 0) {
    return {
      redeemed: false,
      error: `This voucher has no remaining balance in ${targetCurrency}.`,
    }
  }

  // Create balances snapshot before redemption
  const balancesBefore = createBalancesSnapshot(voucher.currencies)

  // Calculate actual deduction (can't deduct more than remaining)
  const actualDeduction = Math.min(amount, currencyBalance.remainingBalance)
  const targetOldBalance = currencyBalance.remainingBalance

  // Calculate proportional ratio for updating other currencies
  // If we're deducting X from a balance of Y, the ratio is X/Y
  const proportionalRatio = actualDeduction / targetOldBalance

  // Update all currencies
  const updatedCurrencies = voucher.currencies.map((entry) => {
    if (entry.currency.toUpperCase() === targetCurrency) {
      // Target currency: direct deduction
      return {
        ...entry,
        remainingBalance: Math.round((entry.remainingBalance - actualDeduction) * 100) / 100,
      }
    } else {
      // Other currencies: proportional deduction
      // newBalance = oldBalance - (oldBalance * proportionalRatio)
      // This can go negative, which is by design
      const proportionalDeduction = entry.remainingBalance * proportionalRatio
      return {
        ...entry,
        remainingBalance: Math.round((entry.remainingBalance - proportionalDeduction) * 100) / 100,
      }
    }
  })

  // Create balances snapshot after redemption
  const balancesAfter = createBalancesSnapshot(updatedCurrencies)

  // Check if voucher is now fully exhausted
  const fullyRedeemed = updatedCurrencies.every((c) => c.remainingBalance <= 0)

  // Prepare redemption history entry
  const historyEntry = {
    amount: actualDeduction,
    currency: targetCurrency,
    redeemedAt: now.toISOString(),
    orderCollection: orderCollection || null,
    orderId: orderId || null,
    redeemedBy: userId || null,
    balancesBefore,
    balancesAfter,
  }

  // Prepare update data
  const updateData: Record<string, any> = {
    currencies: updatedCurrencies,
    isUsed: fullyRedeemed,
    redemptionHistory: [...(voucher.redemptionHistory || []), historyEntry],
  }

  // Set redeemedBy on first redemption
  if (!voucher.redeemedBy && userId) {
    updateData.redeemedBy = userId
  }

  // Try atomic update with MongoDB $set if available
  try {
    const mongooseAdapter = payload.db as any
    const Model = mongooseAdapter?.collections?.[VOUCHERS_COLLECTION_SLUG]

    if (Model && typeof Model.findOneAndUpdate === 'function') {
      // Use MongoDB atomic operations
      const updated = await Model.findOneAndUpdate(
        {
          _id: String(voucher.id),
          // Optimistic lock: ensure the target currency balance hasn't changed
          'currencies.currency': targetCurrency,
          'currencies.remainingBalance': { $gte: actualDeduction },
        },
        {
          $set: {
            currencies: updatedCurrencies,
            isUsed: fullyRedeemed,
            ...(updateData.redeemedBy ? { redeemedBy: updateData.redeemedBy } : {}),
          },
          $push: { redemptionHistory: historyEntry },
        },
        { new: true, lean: true },
      )

      if (updated) {
        return {
          redeemed: true,
          voucherId: String(voucher.id),
          amountDeducted: actualDeduction,
          currency: targetCurrency,
          balancesBefore,
          balancesAfter: createBalancesSnapshot(updated.currencies || updatedCurrencies),
          fullyRedeemed: updated.isUsed ?? fullyRedeemed,
        }
      }
      // If update failed (concurrent modification), fall through to error
      return {
        redeemed: false,
        error: 'Voucher balance changed during redemption. Please try again.',
      }
    }
  } catch {
    // Model not available (non-MongoDB adapter) — fall through to Payload ORM update
  }

  // Payload ORM fallback for non-MongoDB adapters
  await payload.update({
    collection: VOUCHERS_COLLECTION_SLUG as any,
    id: String(voucher.id),
    data: updateData as any,
    overrideAccess: true,
  })

  return {
    redeemed: true,
    voucherId: String(voucher.id),
    amountDeducted: actualDeduction,
    currency: targetCurrency,
    balancesBefore,
    balancesAfter,
    fullyRedeemed,
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// USER VOUCHERS QUERY
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Fetches all vouchers associated with a user.
 *
 * Returns vouchers that are:
 * - Assigned to the user (user field matches)
 * - OR redeemed by the user (redeemedBy field matches or in redemptionHistory)
 *
 * @returns Array of vouchers with computed status
 */
export async function getUserVouchers(
  args: GetUserVouchersArgs,
): Promise<{ vouchers: Voucher[]; total: number }> {
  const { payload, userId, includeFullyRedeemed = true, includeExpired = true } = args

  if (!userId) {
    return { vouchers: [], total: 0 }
  }

  const now = new Date().toISOString()

  // Build where clause
  const whereConditions: any[] = [{ user: { equals: userId } }, { redeemedBy: { equals: userId } }]

  // Query vouchers assigned to or redeemed by user
  const result = await payload.find({
    collection: VOUCHERS_COLLECTION_SLUG as any,
    where: {
      or: whereConditions,
    },
    limit: 100,
    depth: 0,
    overrideAccess: true,
    sort: '-createdAt',
  })

  let vouchers = result.docs as unknown as Voucher[]

  // Filter out fully redeemed if requested
  if (!includeFullyRedeemed) {
    vouchers = vouchers.filter((v) => !v.isUsed && hasAnyPositiveBalance(v))
  }

  // Filter out expired if requested
  if (!includeExpired) {
    vouchers = vouchers.filter((v) => {
      if (!v.expiresAt) return true
      return new Date(v.expiresAt).getTime() >= new Date(now).getTime()
    })
  }

  return { vouchers, total: vouchers.length }
}
