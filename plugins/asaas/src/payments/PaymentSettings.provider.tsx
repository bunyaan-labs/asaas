'use client'

import React, { createContext, useContext, ReactNode } from 'react'

export interface StripePublicSettings {
  enabled: boolean
  mode?: 'express' | 'connect' | 'direct'
  /** Active Stripe environment (`'test'` or `'live'`) when known. */
  environment?: 'test' | 'live'
  /** True when Stripe is currently operating in Test Mode (`pk_test_*` or Express test slot). */
  isTestMode?: boolean
  connectedAccountId?: string | null
  merchantUserId: string | null
  platformFeePercent: number
  platformPublicKey: string | null
  geoBlocked?: boolean
  geoCountry?: string | null
  geoReason?: 'sanctioned_country' | 'sanctioned_region' | null
}

export interface BankTransferPublicSettings {
  enabled: boolean
  bankName: string | null
  accountHolderName: string | null
  accountNumber: string | null
  sortCode: string | null
  bic: string | null
  swiftCode: string | null
}

export interface PaypalPublicSettings {
  enabled: boolean
  /** Public client ID only — secret is never sent to the client */
  clientId: string | null
}

export interface MoneyTransferPublicSettings {
  enabled: boolean
  serviceName: string | null
  serviceInstructions: any | null
}

export interface CashPublicSettings {
  instantCashEnabled: boolean
  cashOnDeliveryEnabled: boolean
  cashOnDeliveryInstructions: string | null
}

export interface MolliePublicSettings {
  enabled: boolean
  mode?: 'express' | 'connect' | 'direct'
  connectedAccountId?: string | null
}

export interface PublicPaymentSettings {
  stripe: StripePublicSettings
  bankTransfer: BankTransferPublicSettings
  paypal: PaypalPublicSettings
  moneyTransfer: MoneyTransferPublicSettings
  cash: CashPublicSettings
  mollie: MolliePublicSettings
}

export type EnabledPaymentMethod =
  'stripe' | 'bankTransfer' | 'paypal' | 'moneyTransfer' | 'cash' | 'mollie'

export interface PaymentSettingsContextType {
  settings: PublicPaymentSettings | null | undefined
  enabledMethods: EnabledPaymentMethod[]
  hasPaymentMethod: boolean
  /** true when Stripe is enabled and a Connected account is active */
  stripeReady: boolean
}

const PaymentSettingsContext = createContext<PaymentSettingsContextType | undefined>(undefined)

export const useOptionalPaymentSettings = (): PaymentSettingsContextType | null =>
  useContext(PaymentSettingsContext) ?? null

export const usePaymentSettings = (): PaymentSettingsContextType => {
  const context = useContext(PaymentSettingsContext)
  if (context === undefined) {
    throw new Error('usePaymentSettings must be used within a PaymentSettingsProvider')
  }
  return context
}

export const PaymentSettingsProvider: React.FC<{
  children: ReactNode
  settings: PublicPaymentSettings | null | undefined
}> = ({ children, settings }) => {
  const enabledMethods: EnabledPaymentMethod[] = []

  // stripeReady = Stripe is enabled AND the publishable key is present AND visitor is not geo-blocked.
  // Works for both Direct mode (no connected account) and Connect mode (merchantUserId set).
  const stripeReady =
    (settings?.stripe?.enabled ?? false) &&
    Boolean(settings?.stripe?.platformPublicKey) &&
    !settings?.stripe?.geoBlocked

  if (stripeReady) enabledMethods.push('stripe')
  if (settings?.bankTransfer?.enabled) enabledMethods.push('bankTransfer')
  if (settings?.paypal?.enabled) enabledMethods.push('paypal')
  if (settings?.mollie?.enabled) enabledMethods.push('mollie')
  if (settings?.moneyTransfer?.enabled) enabledMethods.push('moneyTransfer')
  if (settings?.cash?.instantCashEnabled || settings?.cash?.cashOnDeliveryEnabled)
    enabledMethods.push('cash')

  const value: PaymentSettingsContextType = {
    settings,
    enabledMethods,
    hasPaymentMethod: enabledMethods.length > 0,
    stripeReady,
  }

  return <PaymentSettingsContext.Provider value={value}>{children}</PaymentSettingsContext.Provider>
}
