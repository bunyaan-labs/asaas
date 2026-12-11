'use client'

import React from 'react'
import { useRowLabel } from '@payloadcms/ui'

/**
 * Custom row label for Tax Class array items.
 * Displays the class name and rate.
 */
export const TaxClassRowLabel: React.FC = () => {
  const { data, rowNumber } = useRowLabel<{
    slug?: string
    name?: string
    rate?: number
  }>()

  const name = data?.name || data?.slug || `Class ${(rowNumber ?? 0) + 1}`
  const rate = typeof data?.rate === 'number' ? ` (${data.rate}%)` : ''

  return (
    <span>
      🏷️ {name}{rate}
    </span>
  )
}
