'use client'

import React from 'react'
import { BUNYAAN_CLOUD_HUB_URL } from '../../constants'
import { getMultisitesTranslations } from '../../i18n'

export interface ConnectRealtimeCloudBannerProps {
  visible: boolean
  locale?: string
  settingsHref?: string
}

export const ConnectRealtimeCloudBanner: React.FC<ConnectRealtimeCloudBannerProps> = ({
  visible,
  locale,
  settingsHref = '/admin/globals/notification-settings',
}) => {
  if (!visible) return null

  const t = getMultisitesTranslations(locale).realtime
  const isRtl = locale?.toLowerCase().startsWith('ar')

  return (
    <div
      className="multisites-banner"
      role="region"
      aria-label={t.bannerTitle}
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <div style={{ flex: '1 1 320px' }}>
        <div style={{ fontWeight: 600, marginBottom: '0.2rem' }}>{t.bannerTitle}</div>
        <div style={{ fontSize: '0.85rem', color: 'var(--theme-elevation-650)' }}>
          {t.bannerDescription}
        </div>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.55rem' }}>
        <a
          href={settingsHref}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            padding: '0.5rem 0.9rem',
            borderRadius: '6px',
            background: 'var(--theme-success-500)',
            color: 'var(--theme-elevation-0, #fff)',
            textDecoration: 'none',
            fontWeight: 600,
            fontSize: '0.85rem',
            whiteSpace: 'nowrap',
          }}
        >
          {t.bannerButton}
        </a>
        <a
          href={BUNYAAN_CLOUD_HUB_URL}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            padding: '0.5rem 0.85rem',
            borderRadius: '6px',
            border: '1px solid var(--theme-elevation-250)',
            background: 'var(--theme-bg)',
            color: 'var(--theme-text)',
            textDecoration: 'none',
            fontWeight: 500,
            fontSize: '0.82rem',
            whiteSpace: 'nowrap',
          }}
        >
          {t.managedHubCta}
        </a>
      </div>
    </div>
  )
}
