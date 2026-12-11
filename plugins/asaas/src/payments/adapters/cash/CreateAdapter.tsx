'use client'

import React from 'react'
import { Banknote, Truck } from 'lucide-react'
import { InstantCashInfo } from './InstantCashInfo'
import { CashOnDeliveryInfo } from './CashOnDeliveryInfo'
import type { PaymentAdapter, RenderFormArgs, CashAdapterConfig } from '../../types'

/**
 * Creates Instant Cash PaymentAdapter (Admin only).
 */
export function createInstantCashAdapter(config: CashAdapterConfig): PaymentAdapter {
  return {
    id: 'instant_cash',
    labelKey: 'paymentBlock.tabInstantCash',
    icon: <Banknote className="h-4 w-4" />,
    requiresIntent: false,
    renderForm: (args: RenderFormArgs) => (
      <InstantCashInfo {...args} instructions={config.cashOnDeliveryInstructions} />
    ),
  }
}

/**
 * Creates Cash on Delivery (COD) PaymentAdapter (Available to all users).
 */
export function createCashOnDeliveryAdapter(config: CashAdapterConfig): PaymentAdapter {
  return {
    id: 'cash_on_delivery',
    labelKey: 'paymentBlock.tabCashOnDelivery',
    icon: <Truck className="h-4 w-4" />,
    requiresIntent: false,
    renderForm: (args: RenderFormArgs) => (
      <CashOnDeliveryInfo {...args} instructions={config.cashOnDeliveryInstructions} />
    ),
  }
}

/**
 * Returns active Cash adapters depending on configuration and user admin status.
 */
export function createCashAdapters(config: CashAdapterConfig): PaymentAdapter[] {
  const adapters: PaymentAdapter[] = []

  // Cash on Delivery is available for all users when enabled
  if (config.cashOnDeliveryEnabled) {
    adapters.push(createCashOnDeliveryAdapter(config))
  }

  // Instant Cash is strictly reserved for Admin users
  if (config.instantCashEnabled && config.isAdmin) {
    adapters.push(createInstantCashAdapter(config))
  }

  return adapters
}

/**
 * Backwards-compatible default creator.
 */
export function createCashAdapter(config: CashAdapterConfig): PaymentAdapter {
  if (config.cashOnDeliveryEnabled) {
    return createCashOnDeliveryAdapter(config)
  }
  return createInstantCashAdapter(config)
}

export default createCashAdapters
