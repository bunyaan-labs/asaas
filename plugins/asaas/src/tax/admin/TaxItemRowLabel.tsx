'use client'

import React from 'react'
import { useRowLabel } from '@payloadcms/ui'

/**
 * Custom row label for Tax array items.
 * Displays the tax name, rate, and enabled status.
 */
export const TaxItemRowLabel: React.FC = () => {
  const { data, rowNumber } = useRowLabel<{
    name?: string
    slug?: string
    rate?: number
    enabled?: boolean
    calculationMode?: 'inclusive' | 'exclusive'
  }>()

  const name = data?.name || `Tax ${(rowNumber ?? 0) + 1}`
  const rate = typeof data?.rate === 'number' ? `${data.rate}%` : ''
  const mode = data?.calculationMode === 'exclusive' ? ' (excl.)' : ' (incl.)'
  const disabled = data?.enabled === false ? ' [Disabled]' : ''

  return (
    <span>
      {name} {rate}{mode}{disabled}
    </span>
  )
}
