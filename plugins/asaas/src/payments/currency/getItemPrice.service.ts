import 'only-server'

import type { Payload } from 'payload'
import { getPayload } from 'payload'
import { getRequestCurrency } from '../../core/utils/getRequestCurrency'
import { getActiveRates } from './fxSync.service'
import {
  resolveItemPrice,
  type ResolveItemPriceOptions,
  type ResolvedItemPrice,
} from './resolveItemPrice'

async function resolvePayloadInstance(passedPayload?: Payload): Promise<Payload> {
  if (passedPayload && typeof passedPayload.findGlobal === 'function') {
    return passedPayload
  }
  const configModule = await import('@payload-config')
  const config = configModule.default || configModule
  return getPayload({ config })
}

export interface GetItemPriceServerOptions extends ResolveItemPriceOptions {
  /** Optional Payload instance to avoid dynamically loading @payload-config. */
  payload?: Payload
}

/**
 * Authoritative Server-Side Item Price Resolution
 *
 * Reads active WebsiteSettings (Store Default Currency, Currency Conversion Mode, FX Lookup Table Rates),
 * identifies the current request's target currency from request cookies, and returns the accurate resolved price
 * according to the store's settings.
 *
 * - When in `static_rates` (Lookup Table) or `live_api` mode, automated conversion from `baseCurrency`
 *   ALWAYS overrides manual fixed per-currency prices.
 * - When in `manual` ("Fixed Price Per Currency") mode, explicit per-currency prices are strictly required.
 */
export async function getItemPrice(
  item: unknown,
  options: GetItemPriceServerOptions = {},
): Promise<ResolvedItemPrice> {
  let targetCurrency = options.targetCurrency
  if (!targetCurrency) {
    targetCurrency = await getRequestCurrency()
  }

  // If full conversion options are already provided, skip database lookup
  if (options.baseCurrency && options.conversionMode && options.rates) {
    return resolveItemPrice(item, { ...options, targetCurrency })
  }

  const payload = await resolvePayloadInstance(options.payload)
  const fxState = await getActiveRates(payload)

  return resolveItemPrice(item, {
    baseCurrency: options.baseCurrency || fxState.base,
    targetCurrency: targetCurrency || fxState.base,
    conversionMode: options.conversionMode || fxState.mode,
    rates: options.rates ?? fxState.rates,
    roundingMode: options.roundingMode || fxState.roundingMode,
    spreadPercent:
      typeof options.spreadPercent === 'number' ? options.spreadPercent : fxState.spreadPercent,
    enabledCurrencies: options.enabledCurrencies,
    locale: options.locale,
    allowZero: options.allowZero,
    fallbackToBase: options.fallbackToBase,
    isSmallestUnit: options.isSmallestUnit,
    parentDoc: options.parentDoc,
  })
}
