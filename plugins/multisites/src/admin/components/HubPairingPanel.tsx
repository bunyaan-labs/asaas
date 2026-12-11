'use client'

import React, { useEffect, useState } from 'react'
import { toast, useConfig, useDocumentInfo, useFormFields, useTranslation } from '@payloadcms/ui'
import { useMultisitesDateFormat } from '../hooks/useMultisitesDateFormat'

function CopyIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  )
}

function KeyIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="7.5" cy="15.5" r="5.5" />
      <path d="m21 2-9.6 9.6" />
      <path d="m15.5 7.5 3 3L22 7l-3-3" />
    </svg>
  )
}

const TEXT = {
  en: {
    titleUnsaved: 'Pairing & Connection Setup',
    unsavedHint:
      'Enter the Site Name and Site URL below and click Save first. The Site ID and an encrypted Signing Secret are generated automatically for you — once saved, this panel lets you mint a 10-minute one-time pairing token.',
    titleSaved: 'Quick Pair with Spoke Website',
    subtitleSaved:
      'Use a one-time pairing token so the Spoke Admin sets up its Site ID and encrypted Signing Secret automatically — no manual secret copying needed.',
    hubUrlLabel: 'Hub URL (copy into Agent)',
    siteIdLabel: 'Site ID (auto-generated · copy into Agent)',
    copyBtn: 'Copy',
    copiedBtn: 'Copied',
    generateBtn: 'Generate 10-Minute Pairing Token',
    generatingBtn: 'Generating…',
    tokenReadyLabel: 'One-Time Pairing Token (expires in 10 min)',
    copyTokenBtn: 'Copy Token',
    expiresAtPrefix: 'Expires:',
    stepsTitle: 'Next steps on your Spoke Admin Panel:',
    step1: 'Open the Spoke site Admin → Network → Multisites Agent.',
    step2: 'Paste the Hub URL and Pairing Token above into the Quick Pair section.',
    step3: 'Click "Pair with Hub" — the secret is exchanged and encrypted automatically.',
    errorPrefix: 'Could not generate pairing token:',
    clipboardFail: 'Clipboard access unavailable — please copy the value manually.',
  },
  ar: {
    titleUnsaved: 'إعداد الربط والاتصال',
    unsavedHint:
      'أدخل اسم الموقع ورابطه أدناه واضغط حفظ أولاً. يتم توليد معرّف الموقع ومفتاح التوقيع المشفّر تلقائياً، وبعد الحفظ ستتمكن من إصدار رمز ربط مؤقت لمدة 10 دقائق.',
    titleSaved: 'الربط السريع مع الموقع التابع',
    subtitleSaved:
      'استخدم رمز الربط المؤقت ليقوم وكيل الموقع بإعداد معرّف الموقع ومفتاح التوقيع تلقائياً دون نسخ مفاتيح يدوياً.',
    hubUrlLabel: 'رابط مركز الشبكة (للنسخ في الوكيل)',
    siteIdLabel: 'معرّف الموقع (مولد تلقائياً · للنسخ في الوكيل)',
    copyBtn: 'نسخ',
    copiedBtn: 'تم النسخ',
    generateBtn: 'توليد رمز ربط لمدة 10 دقائق',
    generatingBtn: 'جارٍ التوليد…',
    tokenReadyLabel: 'رمز الربط المؤقت (ينتهي خلال 10 دقائق)',
    copyTokenBtn: 'نسخ الرمز',
    expiresAtPrefix: 'ينتهي في:',
    stepsTitle: 'الخطوات التالية في لوحة تحكم الموقع التابع:',
    step1: 'افتح لوحة تحكم الموقع التابع ← شبكة المواقع ← وكيل شبكة المواقع.',
    step2: 'الصق رابط مركز الشبكة ورمز الربط أعلاه في قسم الربط السريع.',
    step3: 'اضغط "ربط مع المركز" ليتم تبادل المفتاح وتشفيره تلقائياً.',
    errorPrefix: 'تعذر توليد رمز الربط:',
    clipboardFail: 'تعذر الوصول للحافظة — يرجى نسخ القيمة يدوياً.',
  },
} as const

export const HubPairingPanel: React.FC = () => {
  const { id, initialData, savedDocumentData } = useDocumentInfo()
  const { config } = useConfig()
  const { i18n } = useTranslation()
  const { formatTime } = useMultisitesDateFormat()
  const isAr = Boolean(i18n?.language?.toLowerCase().startsWith('ar'))
  const t = isAr ? TEXT.ar : TEXT.en

  const liveSiteId = useFormFields(([fields]) => fields?.siteId?.value as string | undefined)
  const resolvedSiteId =
    (typeof liveSiteId === 'string' && liveSiteId.trim()) ||
    (typeof savedDocumentData?.siteId === 'string' && savedDocumentData.siteId.trim()) ||
    (typeof initialData?.siteId === 'string' && initialData.siteId.trim()) ||
    ''

  const [hubOrigin, setHubOrigin] = useState('')
  const [copiedKey, setCopiedKey] = useState<'hubUrl' | 'siteId' | 'token' | null>(null)
  const [generating, setGenerating] = useState(false)
  const [pairingToken, setPairingToken] = useState<string | null>(null)
  const [expiresAt, setExpiresAt] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location?.origin) {
      setHubOrigin(window.location.origin)
    }
  }, [])

  const apiRoute = (config?.routes?.api || '/api').replace(/\/+$/, '')

  const handleCopy = async (value: string, key: 'hubUrl' | 'siteId' | 'token') => {
    if (!value) return
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        throw new Error('Clipboard unavailable')
      }
      await navigator.clipboard.writeText(value)
      setCopiedKey(key)
      toast?.success?.(t.copiedBtn)
      setTimeout(() => {
        setCopiedKey((cur) => (cur === key ? null : cur))
      }, 1800)
    } catch {
      toast?.warning?.(t.clipboardFail)
    }
  }

  const handleGenerateToken = async () => {
    if (!id || generating) return
    setGenerating(true)
    setErrorMsg(null)
    try {
      const res = await fetch(
        `${apiRoute}/multisites/hub/sites/${encodeURIComponent(String(id))}/pairing-token`,
        {
          method: 'POST',
          credentials: 'same-origin',
        },
      )
      const json = (await res.json().catch(() => null)) as Record<string, unknown> | null
      if (!res.ok || typeof json?.pairingToken !== 'string') {
        throw new Error(
          typeof json?.error === 'string' ? json.error : `HTTP ${res.status}`,
        )
      }
      setPairingToken(json.pairingToken)
      setExpiresAt(typeof json.expiresAt === 'string' ? json.expiresAt : null)
      toast?.success?.(t.tokenReadyLabel)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setErrorMsg(`${t.errorPrefix} ${msg}`)
    } finally {
      setGenerating(false)
    }
  }

  const cardStyle: React.CSSProperties = {
    border: '1px solid var(--theme-elevation-200)',
    borderRadius: 'var(--style-radius-m, 8px)',
    background: 'var(--theme-elevation-50)',
    padding: '1rem 1.125rem',
    marginBottom: '1.25rem',
  }

  if (!id) {
    return (
      <div style={cardStyle} dir={isAr ? 'rtl' : 'ltr'}>
        <div style={{ fontWeight: 600, fontSize: '0.95rem', marginBottom: '0.35rem' }}>
          {t.titleUnsaved}
        </div>
        <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--theme-elevation-700)' }}>
          {t.unsavedHint}
        </p>
      </div>
    )
  }

  return (
    <div style={cardStyle} dir={isAr ? 'rtl' : 'ltr'}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: '0.75rem',
          marginBottom: '0.85rem',
        }}
      >
        <div>
          <div style={{ fontWeight: 600, fontSize: '0.95rem', marginBottom: '0.25rem' }}>
            {t.titleSaved}
          </div>
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--theme-elevation-650)' }}>
            {t.subtitleSaved}
          </p>
        </div>
        <button
          type="button"
          className="btn btn--style-primary btn--size-small"
          disabled={generating}
          onClick={() => void handleGenerateToken()}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
        >
          <KeyIcon />
          <span>{generating ? t.generatingBtn : t.generateBtn}</span>
        </button>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '0.75rem',
          marginBottom: pairingToken ? '0.9rem' : 0,
        }}
      >
        <div
          style={{
            border: '1px solid var(--theme-elevation-150)',
            borderRadius: 'var(--style-radius-s, 6px)',
            background: 'var(--theme-input-bg, var(--theme-bg))',
            padding: '0.5rem 0.65rem',
          }}
        >
          <div style={{ fontSize: '0.72rem', color: 'var(--theme-elevation-550)', marginBottom: '0.2rem' }}>
            {t.hubUrlLabel}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
            <code style={{ fontSize: '0.8rem', wordBreak: 'break-all' }}>{hubOrigin || '—'}</code>
            <button
              type="button"
              className="btn btn--style-secondary btn--size-small"
              disabled={!hubOrigin}
              onClick={() => void handleCopy(hubOrigin, 'hubUrl')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', margin: 0 }}
            >
              {copiedKey === 'hubUrl' ? <CheckIcon /> : <CopyIcon />}
              <span>{copiedKey === 'hubUrl' ? t.copiedBtn : t.copyBtn}</span>
            </button>
          </div>
        </div>

        <div
          style={{
            border: '1px solid var(--theme-elevation-150)',
            borderRadius: 'var(--style-radius-s, 6px)',
            background: 'var(--theme-input-bg, var(--theme-bg))',
            padding: '0.5rem 0.65rem',
          }}
        >
          <div style={{ fontSize: '0.72rem', color: 'var(--theme-elevation-550)', marginBottom: '0.2rem' }}>
            {t.siteIdLabel}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
            <code style={{ fontSize: '0.8rem', wordBreak: 'break-all' }}>{resolvedSiteId || '—'}</code>
            <button
              type="button"
              className="btn btn--style-secondary btn--size-small"
              disabled={!resolvedSiteId}
              onClick={() => void handleCopy(resolvedSiteId, 'siteId')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', margin: 0 }}
            >
              {copiedKey === 'siteId' ? <CheckIcon /> : <CopyIcon />}
              <span>{copiedKey === 'siteId' ? t.copiedBtn : t.copyBtn}</span>
            </button>
          </div>
        </div>
      </div>

      {errorMsg ? (
        <div
          style={{
            marginTop: '0.75rem',
            padding: '0.55rem 0.75rem',
            borderRadius: 'var(--style-radius-s, 6px)',
            background: 'var(--theme-error-100, rgba(239, 68, 68, 0.1))',
            color: 'var(--theme-error-500, #dc2626)',
            fontSize: '0.82rem',
          }}
        >
          {errorMsg}
        </div>
      ) : null}

      {pairingToken ? (
        <div
          style={{
            border: '1px solid var(--theme-success-500, #16a34a)',
            borderRadius: 'var(--style-radius-s, 6px)',
            background: 'var(--theme-success-50, rgba(34, 197, 94, 0.08))',
            padding: '0.75rem 0.9rem',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.5rem',
              marginBottom: '0.45rem',
            }}
          >
            <strong style={{ fontSize: '0.82rem' }}>{t.tokenReadyLabel}</strong>
            {expiresAt ? (
              <span style={{ fontSize: '0.75rem', color: 'var(--theme-elevation-600)' }}>
                {t.expiresAtPrefix} {formatTime(expiresAt)}
              </span>
            ) : null}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.65rem' }}>
            <code
              style={{
                fontSize: '0.84rem',
                padding: '0.35rem 0.55rem',
                borderRadius: '4px',
                background: 'var(--theme-bg)',
                border: '1px solid var(--theme-elevation-200)',
                wordBreak: 'break-all',
                flex: 1,
              }}
            >
              {pairingToken}
            </code>
            <button
              type="button"
              className="btn btn--style-primary btn--size-small"
              onClick={() => void handleCopy(pairingToken, 'token')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', margin: 0 }}
            >
              {copiedKey === 'token' ? <CheckIcon /> : <CopyIcon />}
              <span>{copiedKey === 'token' ? t.copiedBtn : t.copyTokenBtn}</span>
            </button>
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--theme-elevation-700)' }}>
            <div style={{ fontWeight: 600, marginBottom: '0.2rem' }}>{t.stepsTitle}</div>
            <ol style={{ margin: 0, paddingInlineStart: '1.2rem' }}>
              <li>{t.step1}</li>
              <li>{t.step2}</li>
              <li>{t.step3}</li>
            </ol>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export default HubPairingPanel
