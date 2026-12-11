'use server'

import { headers } from 'next/headers'
import { getPayload } from 'payload'
import { getRoleChecks } from '../../auth/roleChecks'
import type { ActiveRatesResult, FxSyncResult } from './fxSync.service'

async function getPayloadInstance() {
  const configModule = await import('@payload-config')
  const config = configModule.default || configModule
  return getPayload({ config })
}

/**
 * Admin-only Server Action for triggering an immediate on-demand live FX sync
 * from the Payload Admin / Settings UI (`AGENTS.md` §4.3, `plan` §13.2).
 */
export async function triggerFxSyncAction(): Promise<
  { success: true; data: FxSyncResult } | { success: false; error: string }
> {
  try {
    const payload = await getPayloadInstance()
    const requestHeaders = await headers()
    const { user } = await payload.auth({ headers: requestHeaders })

    if (!user || !getRoleChecks().isAdmin(user)) {
      return {
        success: false,
        error: 'Unauthorized: Only platform administrators can trigger FX rate synchronization.',
      }
    }

    const { syncFxRates } = await import('./fxSync.service')
    const result = await syncFxRates(payload, { force: true })

    if (!result.synced) {
      return {
        success: false,
        error: result.error || 'Failed to synchronize FX exchange rates.',
      }
    }

    return {
      success: true,
      data: result,
    }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Unexpected FX sync error.',
    }
  }
}

/**
 * Server Action returning the active exchange rate snapshot (`getActiveRates`).
 * Safe for storefront & admin client components (never exposes `fxApiConfig.apiKey`).
 */
export async function getActiveRatesAction(): Promise<
  { success: true; data: ActiveRatesResult } | { success: false; error: string }
> {
  try {
    const payload = await getPayloadInstance()
    const { getActiveRates } = await import('./fxSync.service')
    const data = await getActiveRates(payload)
    return { success: true, data }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Unable to load active exchange rates.',
    }
  }
}

