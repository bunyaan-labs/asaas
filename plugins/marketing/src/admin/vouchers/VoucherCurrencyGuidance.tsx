'use client'

import React from 'react'
import { useTranslation } from '@payloadcms/ui'
import { isRtlLocale } from '@bunyaan/locale-utils'

const CONTENT = {
  en: {
    title: 'Multi-Currency Voucher Configuration',
    message: `Select the currencies this voucher should support and enter initial values for each.

• After creation, currencies and initial values cannot be changed
• When redeemed, all currency balances are updated proportionally using current exchange rates
• A currency becomes unavailable when its balance reaches zero or negative
• The voucher is fully exhausted only when ALL currencies have zero or negative balance`,
  },
  ar: {
    title: 'إعداد القسيمة متعددة العملات',
    message: `اختر العملات التي يجب أن تدعمها هذه القسيمة وأدخل القيم الأولية لكل منها.

• بعد الإنشاء، لا يمكن تغيير العملات أو القيم الأولية
• عند الاستخدام، يتم تحديث أرصدة جميع العملات بشكل متناسب باستخدام أسعار الصرف الحالية
• تصبح العملة غير متاحة عندما يصل رصيدها إلى صفر أو أقل
• تُستنفد القسيمة بالكامل فقط عندما يكون رصيد جميع العملات صفراً أو سالباً`,
  },
} as const

function InfoIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4" />
      <path d="M12 8h.01" />
    </svg>
  )
}

/**
 * Admin UI component that displays guidance about multi-currency voucher configuration.
 * This is rendered as a UI field at the top of the voucher form.
 */
export const VoucherCurrencyGuidance: React.FC = () => {
  const translation = useTranslation?.()
  const uiLang: string = translation?.i18n?.language?.startsWith('ar') ? 'ar' : 'en'
  const content = (CONTENT as unknown as Record<string, typeof CONTENT.en>)[uiLang] ?? CONTENT.en

  return (
    <div
      style={{
        display: 'flex',
        gap: '0.75rem',
        padding: '1rem',
        marginBottom: '1.5rem',
        backgroundColor: 'var(--theme-elevation-50, #f8fafc)',
        border: '1px solid var(--theme-elevation-150, #e2e8f0)',
        borderRadius: 'var(--style-radius-m, 8px)',
        direction: isRtlLocale(uiLang) ? 'rtl' : 'ltr',
      }}
    >
      <div
        style={{
          color: 'var(--theme-elevation-600, #475569)',
          marginTop: '0.125rem',
        }}
      >
        <InfoIcon />
      </div>
      <div style={{ flex: 1 }}>
        <h4
          style={{
            margin: '0 0 0.5rem 0',
            fontSize: '0.9375rem',
            fontWeight: 600,
            color: 'var(--theme-elevation-800, #1e293b)',
          }}
        >
          {content.title}
        </h4>
        <div
          style={{
            fontSize: '0.875rem',
            lineHeight: 1.6,
            color: 'var(--theme-elevation-600, #475569)',
            whiteSpace: 'pre-line',
          }}
        >
          {content.message}
        </div>
      </div>
    </div>
  )
}

export default VoucherCurrencyGuidance
