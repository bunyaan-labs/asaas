'use client'

import React from 'react'

/**
 * ServiceDurationCell
 *
 * Renders a duration badge (e.g. "⏱️ 45 min" or "Full Day") in list views.
 */
export const ServiceDurationCell: React.FC<{
  cellData?: any
  rowData?: Record<string, unknown>
}> = ({ cellData, rowData }) => {
  const duration = typeof rowData?.duration === 'number' ? rowData.duration : Number(cellData) || 0
  const durationType = String(rowData?.durationType || 'fixed')

  if (durationType === 'full-day') {
    return (
      <span
        style={{
          fontSize: '11px',
          fontWeight: 600,
          padding: '2px 8px',
          borderRadius: '12px',
          backgroundColor: 'var(--theme-elevation-150, rgba(255,255,255,0.06))',
          color: 'var(--theme-text)',
        }}
      >
        🌅 Full Day
      </span>
    )
  }

  return (
    <span
      style={{
        fontSize: '11px',
        fontWeight: 600,
        padding: '2px 8px',
        borderRadius: '12px',
        backgroundColor: 'var(--theme-elevation-150, rgba(255,255,255,0.06))',
        color: 'var(--theme-text)',
      }}
    >
      ⏱️ {duration} min
    </span>
  )
}

export default ServiceDurationCell
