import React from 'react'
import { headers } from 'next/headers'
import type { Payload } from 'payload'
import { getRoleChecks } from '@/auth/roleChecks'
import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import {
  isExpressConnectionActive,
  isExpressSlotConnected,
  isProductionRuntime,
  readStripeExpressConnections,
  resolveStripeOperatingMode,
} from '../utils/expressGateway'
import { StripeTestModeBanner } from './StripeTestModeBanner.client'

export interface StripeTestModeBannerServerProps {
  payload?: Payload
  user?: Record<string, any> | null
}

/**
 * Payload Admin `components.header` Server Component.
 *
 * Displays a global production warning banner to administrators whenever Stripe
 * Express is actively enabled in Test Mode on a non-localhost domain.
 * Returns `null` with zero DB queries on localhost, in Direct/Platform `.env`
 * modes, or for non-admin users.
 */
export const StripeTestModeBannerServer: React.FC<StripeTestModeBannerServerProps> = async (
  props,
) => {
  if (resolveStripeOperatingMode() !== 'express') {
    return null
  }

  let reqHeaders: Awaited<ReturnType<typeof headers>> | undefined
  try {
    reqHeaders = await headers()
  } catch {
    reqHeaders = undefined
  }

  if (!isProductionRuntime(reqHeaders)) {
    return null
  }

  const payload = props?.payload ?? (await getResolvedPayload().catch(() => null))
  if (!payload) {
    return null
  }

  let user = props?.user ?? null
  if (!user && reqHeaders) {
    try {
      const authResult = await payload.auth({ headers: reqHeaders })
      user = (authResult?.user as Record<string, any> | null) ?? null
    } catch {
      user = null
    }
  }

  if (!user || !getRoleChecks().isAdmin(user)) {
    return null
  }

  const dual = await readStripeExpressConnections(payload)
  const testActive = isExpressConnectionActive(dual.test)
  const liveConnected = isExpressSlotConnected(dual.live)
  const initialVisible = dual.enabled && dual.activeEnvironment === 'test' && testActive
  const adminRoute = payload.config?.routes?.admin || '/admin'

  // Only mount when Stripe Express has at least one connected environment on production
  if (!initialVisible && !liveConnected && !isExpressSlotConnected(dual.test)) {
    return null
  }

  return (
    <StripeTestModeBanner
      initialVisible={initialVisible}
      hasLiveConnected={liveConnected}
      adminRoute={adminRoute}
    />
  )
}
