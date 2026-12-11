'use client'

import { Landmark } from 'lucide-react'
import { BankTransferInfo } from './BankTransferInfo'
import type { PaymentAdapter, RenderFormArgs } from '../../types'

export interface BankTransferAdapterConfig {
  bankName?: string | null
  accountName?: string | null
  iban?: string | null
  swiftCode?: string | null
}

/**
 * Creates a PaymentAdapter for manual bank transfers.
 *
 * Bank transfer is a manual/offline method, so:
 * - `requiresIntent` is false (no online payment intent)
 * - `verifyAndRecord` is omitted (confirmation is done manually by staff)
 *
 * The form simply displays the bank details for the user to copy.
 */
export function createBankTransferAdapter(config: BankTransferAdapterConfig): PaymentAdapter {
  return {
    id: 'bank',
    labelKey: 'paymentBlock.tabBank',
    icon: <Landmark className="h-4 w-4" />,
    requiresIntent: false,

    renderForm: (args: RenderFormArgs) => (
      <BankTransferInfo
        {...args}
        bankName={config.bankName}
        accountName={config.accountName}
        iban={config.iban}
        swiftCode={config.swiftCode}
      />
    ),
  }
}
