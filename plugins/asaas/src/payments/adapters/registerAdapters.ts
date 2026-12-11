/**
 * Payment Adapter Registry — Extension Point
 *
 * This file is USERLAND. Forks of ASAS-Template edit THIS file to add,
 * remove, or override payment gateways.
 */

import type { PaymentAdapter, AdapterRegistryConfig } from '../types'
import { createStripeCardAdapter, createStripeWalletAdapter } from './stripe/CreateAdapters'
import { createPayPalAdapter } from './paypal/CreateAdapter'
import { createMollieAdapter } from './mollie/CreateAdapter'
import { createBankTransferAdapter } from './bank-transfer/CreateAdapter'
import { createMoneyTransferAdapter } from './money-transfer/CreateAdapter'
import { createCashAdapters } from './cash/CreateAdapter'

export async function registerAdapters(config: AdapterRegistryConfig): Promise<PaymentAdapter[]> {
  const adapters: PaymentAdapter[] = []

  // Stripe (skip when visitor or billing/shipping country is geo-blocked)
  if (config.stripe?.enabled && config.stripe?.publishableKey && !config.stripe?.geoBlocked) {
    adapters.push(createStripeCardAdapter(config.stripe))
    adapters.push(createStripeWalletAdapter(config.stripe))
  }

  // PayPal
  if (config.paypal?.enabled) {
    adapters.push(createPayPalAdapter())
  }

  // Mollie
  if (config.mollie?.enabled) {
    adapters.push(createMollieAdapter())
  }

  // Bank Transfer
  if (config.bankTransfer?.enabled) {
    adapters.push(
      createBankTransferAdapter({
        ...config.bankTransfer,
        accountName: config.bankTransfer.accountHolderName,
        iban: config.bankTransfer.bic || config.bankTransfer.accountNumber,
      }),
    )
  }

  // Money Transfer
  if (config.moneyTransfer?.enabled) {
    adapters.push(
      createMoneyTransferAdapter({
        ...config.moneyTransfer,
        receiverName: config.moneyTransfer.serviceName,
        instructions: config.moneyTransfer.instructions,
      }),
    )
  }

  // Cash: Cash on Delivery for all users, Instant Cash strictly for Admin users
  if (config.cash) {
    adapters.push(...createCashAdapters(config.cash))
  }

  return adapters
}
