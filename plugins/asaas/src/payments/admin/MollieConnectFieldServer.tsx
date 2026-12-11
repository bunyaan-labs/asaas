import React from 'react'
import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import {
  buildAdminConnectFieldProps,
  DEFAULT_BUNYAAN_CONNECT_BROKER_URL,
} from '../utils/expressGateway'
import { MollieConnectField } from './MollieConnectField'

/**
 * Server component wrapper for `MollieConnectField`.
 * Resolves mode (`express` | `direct` | `platform`) and safe connection metadata
 * on the server so no `.env` secrets or `expressGatewaySecret` ever reach the browser.
 */
export const MollieConnectFieldServer: React.FC = async () => {
  const payload = await getResolvedPayload().catch(() => null)
  const props = payload
    ? await buildAdminConnectFieldProps(payload, 'mollie')
    : {
        provider: 'mollie' as const,
        mode: 'express' as const,
        connection: null,
        directConfigStatus: { hasWebhookSecret: false },
        brokerUrl: DEFAULT_BUNYAAN_CONNECT_BROKER_URL,
      }

  return (
    <MollieConnectField
      mode={props.mode}
      connection={props.connection}
      directConfigStatus={props.directConfigStatus}
      brokerUrl={props.brokerUrl}
    />
  )
}
