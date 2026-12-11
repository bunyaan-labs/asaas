'use client'

import React, { useEffect, useRef, useState } from 'react'
import { useDocumentInfo, useForm } from '@payloadcms/ui'
import { useAdminStoreCurrency } from '../../core/admin/useAdminStoreCurrency'

export interface CurrencyPricingNoticeProps {
  defaultCurrency?: string
}

export const CurrencyPricingNotice: React.FC<CurrencyPricingNoticeProps> = ({
  defaultCurrency: explicitDefaultCurrency,
}) => {
  const { defaultCurrency, currencyConversionMode, isLoaded } =
    useAdminStoreCurrency(explicitDefaultCurrency)

  const [isRtl, setIsRtl] = useState(false)
  const hasInitializedRef = useRef(false)

  // Safely read DocumentInfo and Form contexts
  let docInfo: any
  let form: any
  try {
    docInfo = typeof useDocumentInfo === 'function' ? useDocumentInfo() : undefined
  } catch {
    docInfo = undefined
  }
  try {
    form = typeof useForm === 'function' ? useForm() : undefined
  } catch {
    form = undefined
  }

  const isNewDoc = !docInfo?.id

  // Auto-enable store default currency on brand new product documents
  useEffect(() => {
    if (!isNewDoc || !isLoaded || !defaultCurrency || hasInitializedRef.current) return
    if (!form?.dispatchFields || !form?.getField) return

    const defaultCode = defaultCurrency.trim().toUpperCase()
    const defaultEnabledPath = `priceIn${defaultCode}Enabled`
    const defaultField = form.getField(defaultEnabledPath)
    const usdField = form.getField('priceInUSDEnabled')

    if (defaultField && defaultField.value !== true) {
      hasInitializedRef.current = true
      form.dispatchFields({ type: 'UPDATE', path: defaultEnabledPath, value: true })
      if (defaultCode !== 'USD' && usdField && usdField.value === true) {
        form.dispatchFields({ type: 'UPDATE', path: 'priceInUSDEnabled', value: false })
      }
    }
  }, [defaultCurrency, form, isLoaded, isNewDoc])

  useEffect(() => {
    if (typeof document !== 'undefined') {
      const dir = document.documentElement.dir?.toLowerCase()
      const lang = document.documentElement.lang?.toLowerCase()
      setIsRtl(dir === 'rtl' || (Boolean(lang) && lang.startsWith('ar')))
    }
  }, [])

  if (!isLoaded) {
    return null
  }

  const isAutomated =
    currencyConversionMode === 'static_rates' || currencyConversionMode === 'live_api'

  if (isAutomated) {
    const modeLabelEn =
      currencyConversionMode === 'static_rates'
        ? 'Static Exchange Rate Table'
        : 'Live Exchange Rate API'
    const modeLabelAr =
      currencyConversionMode === 'static_rates'
        ? 'جدول أسعار الصرف الثابتة'
        : 'ربط حي بأسعار الصرف'

    return (
      <div
        role="alert"
        aria-live="polite"
        style={{
          border: '1.5px solid #ef4444',
          backgroundColor: 'var(--theme-error-50, #fef2f2)',
          color: 'var(--theme-error-900, #7f1d1d)',
          borderRadius: '8px',
          padding: '16px 20px',
          margin: '16px 0 20px 0',
          boxShadow: '0 1px 3px 0 rgba(239, 68, 68, 0.1)',
          direction: isRtl ? 'rtl' : 'ltr',
          textAlign: isRtl ? 'right' : 'left',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px' }}>
          <div
            style={{
              flexShrink: 0,
              width: '28px',
              height: '28px',
              borderRadius: '50%',
              backgroundColor: '#fee2e2',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#dc2626',
              marginTop: '1px',
            }}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
          </div>

          <div style={{ flex: 1 }}>
            <h4
              style={{
                margin: '0 0 6px 0',
                fontSize: '14px',
                fontWeight: 700,
                color: '#991b1b',
                lineHeight: 1.3,
              }}
            >
              {isRtl
                ? '⚠️ الأسعار المحددة يدوياً للعملات الثانوية متجاوزة وغير مفعلة'
                : '⚠️ Manual Secondary Currency Prices are Overridden by Settings'}
            </h4>

            <p
              style={{
                margin: '0 0 8px 0',
                fontSize: '13px',
                lineHeight: 1.55,
                color: '#b91c1c',
              }}
            >
              {isRtl ? (
                <>
                  المتجر مضبوط حالياً على التحويل التلقائي للعملات (<strong>{modeLabelAr}</strong>).
                  يتم احتساب أسعار العملات الثانوية تلقائياً بناءً على العملة الأساسية للمتجر (
                  <strong>{defaultCurrency || 'USD'}</strong>). أي أسعار محددة أدناه للعملات
                  الثانوية <strong>متجاوزة حالياً ولن يتم احتسابها أو عرضها للعملاء</strong> في
                  المتجر.
                </>
              ) : (
                <>
                  The store is currently configured for automated conversion (
                  <strong>{modeLabelEn}</strong>). All secondary currency prices are calculated
                  automatically from the Store Default Currency (
                  <strong>{defaultCurrency || 'USD'}</strong>). Any manual prices entered below for
                  secondary currencies are <strong>currently overridden and will NOT be counted</strong> on
                  the storefront.
                </>
              )}
            </p>

            <div
              style={{
                fontSize: '12px',
                lineHeight: 1.5,
                color: '#7f1d1d',
                opacity: 0.9,
                borderTop: '1px dashed rgba(239, 68, 68, 0.3)',
                paddingTop: '8px',
                marginTop: '8px',
              }}
            >
              {isRtl
                ? '💡 لاستخدام التسعير اليدوي المخصص لكل عملة، اضبط خيار "طريقة تحويل وتسعير العملات" على "سعر ثابت لكل عملة" في إعدادات الموقع ← اللغات والعملات.'
                : '💡 To use manual per-currency prices instead, switch Multi-Currency Conversion Mode to "Fixed Price Per Currency" in Website Settings → Locale and Currency.'}
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div
      role="note"
      style={{
        border: '1.5px solid #3b82f6',
        backgroundColor: 'var(--theme-info-50, #eff6ff)',
        color: 'var(--theme-info-900, #1e3a8a)',
        borderRadius: '8px',
        padding: '14px 18px',
        margin: '16px 0 20px 0',
        direction: isRtl ? 'rtl' : 'ltr',
        textAlign: isRtl ? 'right' : 'left',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
        <div
          style={{
            flexShrink: 0,
            width: '26px',
            height: '26px',
            borderRadius: '50%',
            backgroundColor: '#dbeafe',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#2563eb',
            marginTop: '1px',
          }}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="16" x2="12" y2="12" />
            <line x1="12" y1="8" x2="12.01" y2="8" />
          </svg>
        </div>

        <div style={{ flex: 1 }}>
          <h4
            style={{
              margin: '0 0 4px 0',
              fontSize: '13px',
              fontWeight: 700,
              color: '#1d4ed8',
              lineHeight: 1.3,
            }}
          >
            {isRtl
              ? `طريقة التسعير: سعر ثابت لكل عملة (العملة الأساسية للمتجر: ${defaultCurrency || 'USD'})`
              : `Pricing Mode: Fixed Price Per Currency (Store Default Base: ${defaultCurrency || 'USD'})`}
          </h4>

          <p
            style={{
              margin: 0,
              fontSize: '12.5px',
              lineHeight: 1.5,
              color: '#1e40af',
            }}
          >
            {isRtl
              ? `الأسعار المحددة أدناه لكل عملة مفعلة ستُعتمد مباشرة في المتجر. يرجى التأكد من إدخال السعر بالعملة الأساسية للمتجر (${defaultCurrency || 'USD'}). العملات التي لم يُحدد لها سعر مفعل لن تكون متاحة للشراء.`
              : `Prices entered below for each enabled currency will be used directly on the storefront. Please ensure you set the price in your store's default base currency (${defaultCurrency || 'USD'}). Currencies without an enabled price will not be available for purchase.`}
          </p>
        </div>
      </div>
    </div>
  )
}

