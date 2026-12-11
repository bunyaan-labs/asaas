'use client'

import React from 'react'
import { getMultisitesTranslations, resolveMultisitesLocale } from '../../i18n'

export interface DashboardHomeLinkProps {
  adminRoute?: string
  locale?: string
}

export const DashboardHomeLink: React.FC<DashboardHomeLinkProps> = ({
  adminRoute = '/admin',
  locale,
}) => {
  const t = getMultisitesTranslations(resolveMultisitesLocale(locale))
  const normalizedAdmin =
    adminRoute === ''
      ? '/'
      : (adminRoute || '/admin').replace(/\/+$/, '') || '/'

  return (
    <a
      href={normalizedAdmin}
      className="multisites-dashboard-home-btn"
      aria-label={t.common.backToDashboard}
      title={t.common.backToDashboard}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect width="7" height="9" x="3" y="3" rx="1" />
        <rect width="7" height="5" x="14" y="3" rx="1" />
        <rect width="7" height="9" x="14" y="12" rx="1" />
        <rect width="7" height="5" x="3" y="16" rx="1" />
      </svg>
    </a>
  )
}
