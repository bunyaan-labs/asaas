'use client'

import React from 'react'
import { useRowLabel } from '@payloadcms/ui'

/**
 * Custom row label for Tax Rate array items.
 * Displays the rate name and percentage.
 */
export const TaxRateRowLabel: React.FC = () => {
  const { data, rowNumber } = useRowLabel<{
    name?: string
    rate?: number
    country?: string
    isDefault?: boolean
  }>()

  const name = data?.name || `Rate ${(rowNumber ?? 0) + 1}`
  const rate = typeof data?.rate === 'number' ? `${data.rate}%` : ''
  const country = data?.country ? ` (${data.country})` : ''
  const defaultBadge = data?.isDefault ? ' ★' : ''

  return (
    <span>
      {name} {rate}{country}{defaultBadge}
    </span>
  )
}
