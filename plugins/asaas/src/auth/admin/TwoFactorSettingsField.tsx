'use client'

import React from 'react'
import { useConfig, useTranslation } from '@payloadcms/ui'
import { TwoFactorSelfService } from './TwoFactorSelfService.client'

export const TwoFactorSettingsField: React.FC<any> = () => {
  const { config } = useConfig()
  const { i18n } = useTranslation()
  const lang: 'en' | 'ar' = i18n?.language === 'ar' ? 'ar' : 'en'
  const isRtl = lang === 'ar'
  const adminRoute = (config?.routes?.admin || '/admin').replace(/\/+$/, '')

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.75rem',
        marginBottom: '1rem',
      }}
    >
      <div
        style={{
          padding: '0.75rem 1rem',
          borderRadius: 'var(--style-radius-m, 8px)',
          border: '1px solid var(--theme-border-color, #cbd5e1)',
          background: 'var(--theme-elevation-100, #f8fafc)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', maxWidth: '640px' }}>
          <strong style={{ fontSize: '0.925rem' }}>
            {isRtl
              ? 'إعداد المصادقة الثنائية لحسابك الشخصي (المسؤولون والمحررون والمشرفون)'
              : 'Your Personal Authenticator 2FA (Admins, Editors & Moderators)'}
          </strong>
          <span style={{ fontSize: '0.8rem', color: 'var(--theme-elevation-650, #475569)' }}>
            {isRtl
              ? 'هذا التحكم مخصص لتفعيل أو تعطيل تطبيق المصادقة على حسابك الشخصي كمسؤول أو محرر أو مشرف بشكل مستقل عن إعدادات الأعضاء.'
              : 'Manage your own Admin, Editor, or Moderator authenticator app enrollment here separately from member settings.'}
          </span>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <a
            href={`${adminRoute}/account`}
            className="btn btn--style-secondary btn--size-small"
            style={{ textDecoration: 'none' }}
          >
            {isRtl ? 'إعدادات الحساب' : 'My Account'}
          </a>
        </div>
      </div>

      <TwoFactorSelfService locale={lang} compact />
    </div>
  )
}

export default TwoFactorSettingsField
