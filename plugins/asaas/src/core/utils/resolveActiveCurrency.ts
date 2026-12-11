/**
 * Pure, isomorphic helper to resolve the active default currency from a settings document.
 * Safe to import in both Client and Server Components (NO 'only-server' dependency).
 */

/**
 * Last-resort currency when neither the settings global nor the environment
 * provides one. Kept as `'USD'` for backward compatibility.
 */
const LAST_RESORT_CURRENCY = 'USD'

/**
 * Reads the environment-provided default currency, if any.
 * Safe in Node, Edge, and Browser environments.
 */
function getEnvCurrency(): string | null {
  if (typeof process === 'undefined' || !process?.env) {
    return null
  }
  const candidates = [process.env['ASAAS_DEFAULT_CURRENCY'], process.env['DEFAULT_CURRENCY']]
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim().toUpperCase()
    }
  }
  return null
}

/**
 * The **single** precedence chain for the active currency, as a pure function over a
 * (possibly undefined) settings document:
 *
 * 1. `settings.defaultCurrency`        — canonical field (uppercase ISO code)
 * 2. `settings.supportedCurrencies[0]` — canonical supported list (uppercase ISO codes)
 * 3. `settings.currencies[0]`          — legacy field (lowercase codes, uppercased on read)
 * 4. `ASAAS_DEFAULT_CURRENCY` env
 * 5. `DEFAULT_CURRENCY` env
 * 6. `'USD'`                           — last resort
 */
export function resolveActiveCurrency(settings?: unknown): string {
  const doc = settings as Record<string, unknown> | null | undefined

  // 1. Canonical field
  const defaultCurrency = doc?.['defaultCurrency']
  if (typeof defaultCurrency === 'string' && defaultCurrency.trim()) {
    return defaultCurrency.trim().toUpperCase()
  }

  // 2. Canonical `supportedCurrencies` array (first entry wins when defaultCurrency is absent)
  const supportedCurrencies = doc?.['supportedCurrencies']
  if (Array.isArray(supportedCurrencies) && supportedCurrencies.length > 0) {
    const firstSupported = supportedCurrencies[0]
    if (typeof firstSupported === 'string' && firstSupported.trim()) {
      return firstSupported.trim().toUpperCase()
    }
  }

  // 3. Legacy `currencies` array (first entry wins)
  const currencies = doc?.['currencies']
  if (Array.isArray(currencies) && currencies.length > 0) {
    const first = currencies[0]
    if (typeof first === 'string' && first.trim()) {
      return first.trim().toUpperCase()
    }
    // Defensive: legacy object shape `{ currency: 'usd' }`
    const nested = (first as Record<string, unknown> | null)?.['currency']
    if (typeof nested === 'string' && nested.trim()) {
      return nested.trim().toUpperCase()
    }
  }

  // 4–5. Environment, then last resort
  return getEnvCurrency() ?? LAST_RESORT_CURRENCY
}
