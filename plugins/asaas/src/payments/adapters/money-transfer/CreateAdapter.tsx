'use client'

import { SendHorizonal } from 'lucide-react'
import { MoneyTransferInfo } from './MoneyTransferInfo'
import type { PaymentAdapter, RenderFormArgs } from '../../types'

export interface MoneyTransferAdapterConfig {
  receiverName?: string | null
  instructions?: string | null
}

/**
 * Creates a PaymentAdapter for MoneyTransfer transfers.
 *
 * MoneyTransfer is a manual/offline method, so:
 * - `requiresIntent` is false (no online payment intent)
 * - `verifyAndRecord` is omitted (confirmation is done manually by staff)
 *
 * The form simply displays the MoneyTransfer instructions for the user.
 */
export function createMoneyTransferAdapter(config: MoneyTransferAdapterConfig): PaymentAdapter {
  return {
    id: 'moneyTransfer',
    labelKey: 'paymentBlock.tabMoneyTransfer',
    icon: <SendHorizonal className="h-4 w-4" />,
    requiresIntent: false,

    renderForm: (args: RenderFormArgs) => (
      <MoneyTransferInfo
        {...args}
        receiverName={config.receiverName}
        instructions={config.instructions}
      />
    ),
  }
}
