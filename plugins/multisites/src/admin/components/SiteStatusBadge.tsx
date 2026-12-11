'use client'

import React from 'react'
import { getMultisitesTranslations } from '../../i18n'
import type { SiteStatus } from '../../types'

export interface SiteStatusBadgeProps {
  status: SiteStatus | string
  locale?: string
}

export const SiteStatusBadge: React.FC<SiteStatusBadgeProps> = ({ status, locale }) => {
  const t = getMultisitesTranslations(locale).status
  const key = status in t ? (status as keyof typeof t) : 'pending'
  const label = t[key]

  const variantClass =
    status === 'online'
      ? 'multisites-pill--online'
      : status === 'offline'
        ? 'multisites-pill--offline'
        : status === 'degraded' || status === 'maintenance'
          ? 'multisites-pill--degraded'
          : ''

  return (
    <span className={`multisites-pill ${variantClass}`} data-status={status}>
      <span className="multisites-dot" aria-hidden="true" />
      <span>{label}</span>
    </span>
  )
}
