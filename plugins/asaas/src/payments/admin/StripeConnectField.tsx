'use client'

import React from 'react'
import { SharedExpressConnectField } from './ExpressConnectPanel'
import type { ExpressConnectPanelProps } from '../utils/expressGateway'

export type StripeConnectFieldProps = Omit<ExpressConnectPanelProps, 'provider'>

/**
 * Admin panel UI for Stripe inside Payment Settings.
 * Defaults to Bunyaan Stripe Express when no Stripe keys exist in `.env`,
 * switches to Direct Mode automatically when `STRIPE_SECRET_KEY` is configured,
 * and supports Self-Hosted Marketplace Connect when `STRIPE_CONNECT_CLIENT_ID` is also set.
 */
export const StripeConnectField: React.FC<StripeConnectFieldProps> = (props) => (
  <SharedExpressConnectField provider="stripe" {...props} />
)
