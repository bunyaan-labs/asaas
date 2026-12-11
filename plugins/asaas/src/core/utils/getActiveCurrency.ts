import 'only-server'
import type { Payload } from 'payload'
import { resolveStoreEnabledCurrencies } from '../static/currencies'
import { resolveActiveCurrency } from './resolveActiveCurrency'

export { resolveActiveCurrency } from './resolveActiveCurrency'

/**
 * Resolves the active currency from a Payload instance by reading the settings global.
 *
 * Use this in Payload hooks and request handlers, where an instance is already available.
 * In Next.js server components/actions prefer the cached `getActiveCurrency()` from
 * `@bunyaan/asaas/utils` (`essentials/actions/getAppSettings.ts`), which delegates to the
 * same precedence via {@link resolveActiveCurrency}.
 *
 * @example
 * ```ts
 * import { getActiveCurrencyFromPayload } from '@bunyaan/asaas/utils'
 *
 * const currency = await getActiveCurrencyFromPayload(payload)
 * const price = formatAmount(amountInCents, currency)
 * ```
 */
export async function getActiveCurrencyFromPayload(payload: Payload): Promise<string> {
  try {
    const settings = await payload.findGlobal({ slug: 'settings' as any, depth: 0 })
    return resolveActiveCurrency(settings)
  } catch {
    // Graceful degradation — DB might not be ready during build
    return resolveActiveCurrency(null)
  }
}

/**
 * Resolves all store-enabled uppercase ISO 4217 currencies from a Payload instance's
 * `settings` global, guaranteed to start with the resolved active default currency.
 */
export async function getStoreEnabledCurrenciesFromPayload(payload: Payload): Promise<string[]> {
  try {
    const settings = await payload.findGlobal({ slug: 'settings' as any, depth: 0 })
    return resolveStoreEnabledCurrencies(settings, resolveActiveCurrency(settings))
  } catch {
    return resolveStoreEnabledCurrencies(null, resolveActiveCurrency(null))
  }
}
