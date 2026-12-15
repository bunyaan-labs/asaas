'use client'

import React, { useMemo } from 'react'
import PageClient from './CheckoutFlow.client'
import { usePaymentSettings } from '@/payments/PaymentSettings.provider'
import type { AdapterRegistryConfig } from '@/payments/client'
import { getComponentOverride } from '@/core/extensibility'

import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'

export interface CheckoutBlockProps {
  title?: string
  pageId?: string | number
  blockId?: string
  locale?: string
  id?: string
}

export const CheckoutBlock: React.FC<CheckoutBlockProps> = (props) => {
  const FlowOverride = getComponentOverride('CheckoutFlow')
  const { title, pageId, blockId: rawBlockId, locale, id } = props
  const blockId = rawBlockId || id
  const { canEdit, isEditModeActive } = useFrontendEdit()
  const editModeActive = canEdit && isEditModeActive
  const { settings } = usePaymentSettings()

  const renderedTitle =
    pageId && blockId ? (
      <EditableText
        value={title ?? ''}
        pageId={pageId}
        blockId={blockId}
        field="title"
        locale={locale}
        placeholder="Checkout"
        as="span"
      />
    ) : (
      title
    )

  const gatewayConfig = useMemo<AdapterRegistryConfig>(() => {
    const stripeSettings = settings?.stripe
    const resolvedMode = stripeSettings?.mode ?? 'direct'
    return {
      stripe: {
        enabled: Boolean(stripeSettings?.enabled && stripeSettings?.platformPublicKey),
        publishableKey: stripeSettings?.platformPublicKey ?? null,
        connectedAccountId: stripeSettings?.connectedAccountId ?? null,
        mode: resolvedMode,
        geoBlocked: Boolean(stripeSettings?.geoBlocked),
        geoCountry: stripeSettings?.geoCountry ?? null,
      },
      paypal: {
        enabled: Boolean(settings?.paypal?.enabled && settings?.paypal?.clientId),
        clientId: settings?.paypal?.clientId ?? null,
      },
      mollie: {
        enabled: Boolean(settings?.mollie?.enabled),
      },
      bankTransfer: {
        enabled: Boolean(settings?.bankTransfer?.enabled),
        bankName: settings?.bankTransfer?.bankName ?? null,
        accountHolderName: settings?.bankTransfer?.accountHolderName ?? null,
        accountNumber: settings?.bankTransfer?.accountNumber ?? null,
        sortCode: settings?.bankTransfer?.sortCode ?? null,
        bic: settings?.bankTransfer?.bic ?? null,
        swiftCode: settings?.bankTransfer?.swiftCode ?? null,
      },
      moneyTransfer: {
        enabled: Boolean(settings?.moneyTransfer?.enabled),
        serviceName: settings?.moneyTransfer?.serviceName ?? null,
        instructions: settings?.moneyTransfer?.serviceInstructions ?? null,
      },
      cash: {
        instantCashEnabled: Boolean(settings?.cash?.instantCashEnabled),
        cashOnDeliveryEnabled: Boolean(settings?.cash?.cashOnDeliveryEnabled),
        cashOnDeliveryInstructions: settings?.cash?.cashOnDeliveryInstructions ?? null,
        isAdmin: false,
      },
    }
  }, [settings])

  const FlowComponent = FlowOverride ?? PageClient

  return (
    <FlowComponent
      {...props}
      gatewayConfig={gatewayConfig}
      title={title ? renderedTitle : editModeActive ? renderedTitle : undefined}
    />
  )
}

export default CheckoutBlock
