import React from 'react'
import { headers } from 'next/headers'
import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import {
  buildAdminConnectFieldProps,
  DEFAULT_BUNYAAN_CONNECT_BROKER_URL,
} from '../utils/expressGateway'
import { resolveStripeGeoCompliance } from '../utils/stripeGeoCompliance'
import { StripeConnectField } from './StripeConnectField'

/**
 * Server component wrapper for `StripeConnectField`.
 * Resolves mode (`express` | `direct` | `platform`), Browser IP geo-compliance,
 * and safe connection metadata on the server so no `.env` secrets or
 * `expressGatewaySecret` ever reach the browser.
 */
export const StripeConnectFieldServer: React.FC = async () => {
  let reqHeaders: Awaited<ReturnType<typeof headers>> | undefined
  try {
    reqHeaders = await headers()
  } catch {
    reqHeaders = undefined
  }
  const payload = await getResolvedPayload().catch(() => null)
  const props = payload
    ? await buildAdminConnectFieldProps(payload, 'stripe', reqHeaders)
    : {
        provider: 'stripe' as const,
        mode: 'express' as const,
        connection: null,
        directConfigStatus: { hasPublishableKey: false, hasWebhookSecret: false },
        brokerUrl: DEFAULT_BUNYAAN_CONNECT_BROKER_URL,
        geoStatus: await resolveStripeGeoCompliance(reqHeaders),
      }

  return (
    <StripeConnectField
      mode={props.mode}
      connection={props.connection}
      directConfigStatus={props.directConfigStatus}
      brokerUrl={props.brokerUrl}
      geoStatus={props.geoStatus}
      activeEnvironment={props.activeEnvironment}
      stripeEnabled={props.stripeEnabled}
      isProduction={props.isProduction}
      isLocalhost={props.isLocalhost}
      environments={props.environments}
    />
  )
}
