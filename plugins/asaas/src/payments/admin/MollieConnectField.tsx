'use client'

import React from 'react'
import { SharedExpressConnectField } from './ExpressConnectPanel'
import type { ExpressConnectPanelProps } from '../utils/expressGateway'

export type MollieConnectFieldProps = Omit<ExpressConnectPanelProps, 'provider'>

/**
 * Admin panel UI for Mollie inside Payment Settings.
 * Defaults to Bunyaan Mollie Express when no Mollie keys exist in `.env`,
 * switches to Direct Mode automatically when `MOLLIE_API_KEY` is configured,
 * and supports Self-Hosted Marketplace Connect when `MOLLIE_CLIENT_ID` is also set.
 */
export const MollieConnectField: React.FC<MollieConnectFieldProps> = (props) => (
  <SharedExpressConnectField provider="mollie" {...props} />
)
