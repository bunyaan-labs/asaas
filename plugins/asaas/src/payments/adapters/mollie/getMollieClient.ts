import { createMollieClient, MollieClient } from '@mollie/api-client'
import { getPayload } from 'payload'
import { ASAAS_SLUGS } from '../asaas/constants'
import {
  type ExpressConnectionRecord,
  isExpressConnectionActive,
  readExpressConnection,
  resolveMollieOperatingMode,
} from '../../utils/expressGateway'

async function getResolvedPayload() {
  const configModule = await import('@payload-config')
  const config = configModule.default || configModule
  return getPayload({ config })
}

export type MollieMode = 'express' | 'direct' | 'connect'

export interface MollieContext {
  mollie: MollieClient | null
  mode: MollieMode
  connectedAccountId: string | null
  userId: string | null
  platformFeePercent: number
  enabled: boolean
  expressConnection?: ExpressConnectionRecord | null
}

interface RawPlatformConfig {
  enabled: boolean
  platformFeePercent: number
}

async function readPlatformConfig(): Promise<RawPlatformConfig> {
  try {
    const payload = await getResolvedPayload()
    const settings: any = await payload.findGlobal({ slug: ASAAS_SLUGS.paymentSettings, depth: 0 })
    return {
      enabled: settings?.mollie?.enabled ?? false,
      platformFeePercent: settings?.mollie?.platformFeePercent ?? 0,
    }
  } catch (err) {
    console.warn('Failed to read payment-settings global for Mollie config', err)
    return { enabled: false, platformFeePercent: 0 }
  }
}

export async function getMollieContext(
  userId?: string | null,
): Promise<MollieContext> {
  const operatingMode = resolveMollieOperatingMode()

  // ── Express mode (default when MOLLIE_API_KEY is absent from .env) ───────
  if (operatingMode === 'express') {
    try {
      const payload = await getResolvedPayload()
      const expressConn = await readExpressConnection(payload, 'mollie')
      const active = isExpressConnectionActive(expressConn)
      return {
        mollie: null,
        mode: 'express',
        connectedAccountId: expressConn?.accountId || null,
        userId: null,
        platformFeePercent: 0,
        enabled: active,
        expressConnection: active ? expressConn : null,
      }
    } catch {
      return {
        mollie: null,
        mode: 'express',
        connectedAccountId: null,
        userId: null,
        platformFeePercent: 0,
        enabled: false,
        expressConnection: null,
      }
    }
  }

  const platformConfig = await readPlatformConfig()
  const directApiKey = process.env.MOLLIE_API_KEY || ''

  const directContext: MollieContext = {
    mollie: directApiKey ? createMollieClient({ apiKey: directApiKey }) : null,
    mode: 'direct',
    connectedAccountId: null,
    userId: null,
    platformFeePercent: 0,
    enabled: platformConfig.enabled && Boolean(directApiKey),
    expressConnection: null,
  }

  if (operatingMode !== 'platform' || !userId) {
    return directContext
  }

  try {
    const payload = await getResolvedPayload()

    const res = await payload.find({
      collection: ASAAS_SLUGS.mollieConnectedAccounts,
      where: { user: { equals: userId } },
      limit: 1,
    })

    const connectedAccount = res.docs[0] as any
    if (
      !connectedAccount ||
      !connectedAccount.connectedAccountId ||
      connectedAccount.connectedAccountStatus !== 'connected' ||
      !connectedAccount.paymentsEnabled
    ) {
      return {
        ...directContext,
        platformFeePercent: platformConfig.platformFeePercent,
      }
    }

    console.warn('Mollie Connect OAuth access tokens are not fully implemented yet.')

    return {
      mollie: directApiKey ? createMollieClient({ apiKey: directApiKey }) : null,
      mode: 'connect',
      connectedAccountId: connectedAccount.connectedAccountId,
      userId: userId as string,
      platformFeePercent: connectedAccount.platformFeeOverride ?? platformConfig.platformFeePercent,
      enabled: platformConfig.enabled && Boolean(directApiKey),
      expressConnection: null,
    }
  } catch (err) {
    console.error('Error resolving Mollie connected account context:', err)
    return directContext
  }
}
