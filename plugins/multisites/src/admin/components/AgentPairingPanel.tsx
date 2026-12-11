'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { toast, useConfig, useTranslation } from '@payloadcms/ui'
import {
  BUNYAAN_CLOUD_HUB_URL,
  buildBunyaanCloudConnectUrl,
  isBunyaanCloudHubUrl,
} from '../../constants'
import { useMultisitesDateFormat } from '../hooks/useMultisitesDateFormat'

interface AgentStatusResponse {
  ok?: boolean
  paired?: boolean
  source?: 'env' | 'config' | 'db' | 'unconfigured'
  hubProvider?: 'bunyaan-cloud' | 'self-hosted' | null
  hubUrl?: string | null
  siteId?: string | null
  hasSigningSecret?: boolean
  useDbConfig?: boolean
  lastHeartbeatAt?: string | null
  lastHeartbeatStatus?: string | null
  lastSsoLoginAt?: string | null
  lastSsoActorEmail?: string | null
}

function PasteIcon() {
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
      <path d="M15 2H9a1 1 0 0 0-1 1v2c0 .6.4 1 1 1h6c.6 0 1-.4 1-1V3c0-.6-.4-1-1-1Z" />
      <path d="M8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2M16 4h2a2 2 0 0 1 2 2v2" />
      <path d="M11 14h10" />
      <path d="m17 10 4 4-4 4" />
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

function CloudIcon() {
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
      <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
    </svg>
  )
}

const TEXT = {
  en: {
    title: 'Hub Connection & Quick Pairing',
    subtitle:
      'Connect this website to Bunyaan Managed Cloud Hub (hub.bunyaan.io) or your own Self-Hosted Hub using a 10-minute pairing token. Site ID and encrypted Signing Secret are configured automatically.',
    statusLoading: 'Checking connection status…',
    statusEnv: 'Connected via Environment Variables',
    statusConfig: 'Connected via Plugin Config',
    statusDb: 'Connected via Database Pairing',
    statusUnpaired: 'Not Paired Yet',
    providerCloudBadge: 'Bunyaan Cloud Hub · Realtime Included ✓',
    providerSelfHostedBadge: 'Self-Hosted Hub',
    envNote:
      'Environment variables (MULTISITES_HUB_URL, MULTISITES_SITE_ID, MULTISITES_SIGNING_SECRET) are set on this server and take precedence over DB values below.',
    configNote:
      'Static plugin config values in payload.config.ts are active. DB pairing overrides config secrets when completed.',
    dbDisabledNote:
      'Interactive DB pairing is disabled (`useDbConfig: false`). Configure MULTISITES_* env vars on the server.',
    activeHubLabel: 'Active Hub URL',
    activeSiteIdLabel: 'Active Site ID',
    secretStatusLabel: 'Signing Secret',
    secretConfigured: 'Configured (encrypted / hidden)',
    secretMissing: 'Not configured',
    lastHeartbeatLabel: 'Last Heartbeat',
    quickPairTitle: 'Choose Hub Mode & Quick Pair',
    tabCloudLabel: 'Bunyaan Cloud Hub (hub.bunyaan.io)',
    tabCloudPill: 'Early Access · Realtime Included',
    tabSelfHostedLabel: 'Self-Hosted Hub',
    tabSelfHostedPill: 'Free & Open-Source',
    cloudCardTitle: 'Bunyaan Managed Cloud Hub (Early Access)',
    cloudCardDesc:
      'Bunyaan Cloud Hub is launching soon at hub.bunyaan.io with hosted Bunyaan Realtime live streaming and omnichannel alerts included. Reserve early access on hub.bunyaan.io, or paste an existing Early Access ms_pair_... token below.',
    cloudStepsTitle: 'Quick 3-Step Setup (Early Access):',
    cloudStep1: '1. Sign up for Early Access & create a site on hub.bunyaan.io.',
    cloudStep2: '2. Copy the 10-minute ms_pair_... token.',
    cloudStep3: '3. Paste the token below and click Connect to Bunyaan Hub.',
    cloudConnectCta: 'Request Early Access / Get Token on hub.bunyaan.io ↗',
    cloudTargetLabel: 'Managed Hub Endpoint (Pre-configured)',
    selfHostedInfo:
      'Connect directly to your own Self-Hosted Hub (role: "hub") — 100% free & unlimited. Self-Hosted Hubs send fleet alerts via your SMTP server by default, with optional Bunyaan Realtime Cloud upgrades in Notification Settings.',
    hubUrlInputLabel: 'Self-Hosted Hub URL',
    hubUrlPlaceholder: 'https://hub.youragency.com or http://localhost:3040',
    tokenInputLabel: 'One-Time Pairing Token (ms_pair_...)',
    tokenPlaceholder: 'Paste ms_pair_... token here',
    returnedTokenNotice:
      'Pairing token pre-filled from your Hub redirect — review the target below and click Connect to finish pairing.',
    pasteBtn: 'Paste from clipboard',
    pastedToast: 'Pasted from clipboard',
    clipboardEmpty: 'Clipboard is empty',
    clipboardFail: 'Clipboard access unavailable — press Ctrl+V to paste',
    pairCloudBtn: 'Connect to Bunyaan Hub',
    pairSelfHostedBtn: 'Pair with Self-Hosted Hub',
    pairingBtn: 'Pairing…',
    heartbeatBtn: 'Send Test Heartbeat Now',
    heartbeatingBtn: 'Sending Heartbeat…',
    missingTokenOnly: 'Please paste your ms_pair_... Pairing Token from hub.bunyaan.io.',
    missingInputs: 'Please enter both Hub URL and the ms_pair_... Pairing Token.',
    pairSuccess: 'Paired with Hub and verified heartbeat!',
    pairSuccessNoHb: 'Paired with Hub (test heartbeat returned an error — check connectivity).',
    heartbeatOk: 'Heartbeat delivered to Hub successfully.',
    heartbeatErr: 'Heartbeat failed:',
  },
  ar: {
    title: 'الربط مع مركز الشبكة والإعداد السريع',
    subtitle:
      'اربط هذا الموقع مع سحابة بنيان المدارة (hub.bunyaan.io) أو مركز شبكة مستضاف ذاتياً عبر رمز ربط مؤقت لمدة 10 دقائق. يتم تبادل معرّف الموقع ومفتاح التوقيع وتشفيرهما تلقائياً.',
    statusLoading: 'جارٍ التحقق من حالة الاتصال…',
    statusEnv: 'متصل عبر متغيرات البيئة (Environment)',
    statusConfig: 'متصل عبر إعدادات الإضافة (Config)',
    statusDb: 'متصل عبر قاعدة البيانات (DB Pairing)',
    statusUnpaired: 'غير مرتبط بعد',
    providerCloudBadge: 'سحابة بنيان المدارة · الإشعارات الفورية مشمولة ✓',
    providerSelfHostedBadge: 'مركز مستضاف ذاتياً',
    envNote:
      'متغيرات البيئة (MULTISITES_HUB_URL, MULTISITES_SITE_ID, MULTISITES_SIGNING_SECRET) مضبوطة على الخادم ولها أولوية على القيم أدناه.',
    configNote:
      'إعدادات الإضافة في payload.config.ts نشطة حالياً. الربط التفاعلي يخزّن القيم في قاعدة البيانات.',
    dbDisabledNote:
      'الربط التفاعلي معطل (useDbConfig: false). يرجى ضبط متغيرات MULTISITES_* على الخادم.',
    activeHubLabel: 'رابط المركز النشط',
    activeSiteIdLabel: 'معرّف الموقع النشط',
    secretStatusLabel: 'مفتاح التوقيع',
    secretConfigured: 'مُهيّأ (مشفّر ومخفي)',
    secretMissing: 'غير مضبوط',
    lastHeartbeatLabel: 'آخر نبضة اتصال',
    quickPairTitle: 'اختر وضع المركز وأتمم الربط السريع',
    tabCloudLabel: 'سحابة بنيان المدارة (hub.bunyaan.io)',
    tabCloudPill: 'وصول مبكر · الإشعارات الفورية مشمولة',
    tabSelfHostedLabel: 'مركز مستضاف ذاتياً (Self-Hosted)',
    tabSelfHostedPill: 'مجاني ومفتوح المصدر',
    cloudCardTitle: 'سحابة بنيان المدارة (وصول مبكر)',
    cloudCardDesc:
      'تُطلق سحابة بنيان المدارة قريباً عبر hub.bunyaan.io مع تضمين البث الفوري والتنبيهات متعددة القنوات. سجّل للوصول المبكر على hub.bunyaan.io أو الصق رمز ربط ms_pair_... إن كان لديك حساب تجريبي.',
    cloudStepsTitle: 'خطوات الربط في 3 خطوات (الوصول المبكر):',
    cloudStep1: '1. سجّل في الوصول المبكر وأضف موقعك في hub.bunyaan.io.',
    cloudStep2: '2. انسخ رمز الربط ms_pair_... المؤقت (10 دقائق).',
    cloudStep3: '3. الصق الرمز أدناه واضغط "ربط بسحابة بنيان".',
    cloudConnectCta: 'طلب وصول مبكر / الحصول على رمز من hub.bunyaan.io ↗',
    cloudTargetLabel: 'عنوان سحابة بنيان المدارة (مُهيّأ تلقائياً)',
    selfHostedInfo:
      'اتصل مباشرة بمركز الشبكة المستضاف ذاتياً (role: "hub") مجاناً وبلا حدود. يرسل المركز المستضاف تنبيهات البريد via SMTP افتراضياً مع إمكانية الترقية لسحابة بنيان للإشعارات الفورية من إعدادات الإشعارات.',
    hubUrlInputLabel: 'رابط المركز المستضاف ذاتياً (Hub URL)',
    hubUrlPlaceholder: 'https://hub.youragency.com أو http://localhost:3040',
    tokenInputLabel: 'رمز الربط المؤقت (ms_pair_...)',
    tokenPlaceholder: 'الصق رمز ms_pair_... هنا',
    returnedTokenNotice:
      'تم تعبئة رمز الربط تلقائياً بعد العودة من المركز — راجع البيانات ثم اضغط زر الربط لإتمام التفعيل.',
    pasteBtn: 'لصق من الحافظة',
    pastedToast: 'تم اللصق من الحافظة',
    clipboardEmpty: 'الحافظة فارغة',
    clipboardFail: 'تعذر الوصول للحافظة — استخدم Ctrl+V للصق',
    pairCloudBtn: 'ربط بسحابة بنيان',
    pairSelfHostedBtn: 'ربط بالمركز المستضاف ذاتياً',
    pairingBtn: 'جارٍ الربط…',
    heartbeatBtn: 'إرسال نبضة اختبار الآن',
    heartbeatingBtn: 'جارٍ الإرسال…',
    missingTokenOnly: 'يرجى لصق رمز الربط المؤقت ms_pair_... الصادر من hub.bunyaan.io.',
    missingInputs: 'يرجى إدخال رابط المركز ورمز الربط المؤقت ms_pair_...',
    pairSuccess: 'تم الربط مع المركز والتحقق من نبضة الاتصال بنجاح!',
    pairSuccessNoHb: 'تم الربط مع المركز (تعذر إرسال نبضة الاختبار — تحقق من الشبكة).',
    heartbeatOk: 'تم إرسال نبضة الاتصال إلى المركز بنجاح.',
    heartbeatErr: 'فشل إرسال نبضة الاتصال:',
  },
} as const

export interface AgentPairingPanelProps {
  initialProviderMode?: 'bunyaan-cloud' | 'self-hosted'
}

export const AgentPairingPanel: React.FC<AgentPairingPanelProps> = ({
  initialProviderMode = 'self-hosted',
}) => {
  const { config } = useConfig()
  const { formatDateTime } = useMultisitesDateFormat()
  const { i18n } = useTranslation()
  const isAr = Boolean(i18n?.language?.toLowerCase().startsWith('ar'))
  const t = isAr ? TEXT.ar : TEXT.en

  const apiRoute = (config?.routes?.api || '/api').replace(/\/+$/, '')

  const [status, setStatus] = useState<AgentStatusResponse | null>(null)
  const [loadingStatus, setLoadingStatus] = useState(true)
  const [providerMode, setProviderMode] = useState<'bunyaan-cloud' | 'self-hosted'>(
    initialProviderMode,
  )
  const userPickedModeRef = useRef(false)
  const [cloudConnectUrl, setCloudConnectUrl] = useState(() => buildBunyaanCloudConnectUrl())
  const [returnedTokenBanner, setReturnedTokenBanner] = useState(false)

  const [hubUrlInput, setHubUrlInput] = useState('')
  const [pairingTokenInput, setPairingTokenInput] = useState('')
  const [pastedWhich, setPastedWhich] = useState<'hubUrl' | 'token' | null>(null)
  const [pairing, setPairing] = useState(false)
  const [sendingHb, setSendingHb] = useState(false)
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null,
  )

  // Handle guided redirect return (?pairingToken=...&hubUrl=...) safely without auto-POSTing
  useEffect(() => {
    if (typeof window === 'undefined') return

    setCloudConnectUrl(
      buildBunyaanCloudConnectUrl({
        siteUrl: window.location.origin,
        returnUrl: `${window.location.origin}${window.location.pathname}`,
      }),
    )

    try {
      const sp = new URLSearchParams(window.location.search)
      const qToken = sp.get('pairingToken')?.trim()
      const qHubUrl = sp.get('hubUrl')?.trim()

      if (qToken || qHubUrl) {
        userPickedModeRef.current = true
        if (qHubUrl) {
          const clean = qHubUrl.replace(/\/+$/, '')
          setHubUrlInput(clean)
          setProviderMode(isBunyaanCloudHubUrl(clean) ? 'bunyaan-cloud' : 'self-hosted')
        } else {
          setProviderMode('bunyaan-cloud')
        }
        if (qToken) {
          setPairingTokenInput(qToken)
          setReturnedTokenBanner(true)
        }

        sp.delete('pairingToken')
        sp.delete('hubUrl')
        const nextSearch = sp.toString()
        const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`
        window.history.replaceState({}, '', cleanUrl)
      }
    } catch {
      // Ignore malformed query strings
    }
  }, [])

  const loadStatus = useCallback(async () => {
    setLoadingStatus(true)
    try {
      const res = await fetch(`${apiRoute}/multisites/agent-status`, {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
      })
      const json = (await res.json().catch(() => null)) as AgentStatusResponse | null
      if (res.ok && json) {
        setStatus(json)
        if (json.hubUrl && !isBunyaanCloudHubUrl(json.hubUrl)) {
          setHubUrlInput((prev) => prev || json.hubUrl || '')
        }
        if (
          !userPickedModeRef.current &&
          (json.hubProvider === 'self-hosted' || json.hubProvider === 'bunyaan-cloud')
        ) {
          setProviderMode(json.hubProvider)
        }
      }
    } catch {
      // Non-fatal: keep panel usable
    } finally {
      setLoadingStatus(false)
    }
  }, [apiRoute])

  useEffect(() => {
    void loadStatus()
  }, [loadStatus])

  const handleSelectMode = (next: 'bunyaan-cloud' | 'self-hosted') => {
    userPickedModeRef.current = true
    setProviderMode(next)
    setFeedback(null)
  }

  const handlePasteInto = async (which: 'hubUrl' | 'token') => {
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.readText) {
        toast?.warning?.(t.clipboardFail)
        return
      }
      const raw = (await navigator.clipboard.readText()).trim()
      if (!raw) {
        toast?.info?.(t.clipboardEmpty)
        return
      }
      if (which === 'hubUrl') {
        setHubUrlInput(raw.replace(/\/+$/, ''))
      } else {
        setPairingTokenInput(raw)
      }
      setPastedWhich(which)
      toast?.success?.(t.pastedToast)
      setTimeout(() => {
        setPastedWhich((cur) => (cur === which ? null : cur))
      }, 1800)
    } catch {
      toast?.warning?.(t.clipboardFail)
    }
  }

  const handlePair = async () => {
    const cleanHubUrl =
      providerMode === 'bunyaan-cloud'
        ? BUNYAAN_CLOUD_HUB_URL
        : hubUrlInput.trim().replace(/\/+$/, '')
    const cleanToken = pairingTokenInput.trim()

    if (!cleanToken || !cleanHubUrl) {
      setFeedback({
        kind: 'error',
        text: providerMode === 'bunyaan-cloud' ? t.missingTokenOnly : t.missingInputs,
      })
      return
    }

    setPairing(true)
    setFeedback(null)
    try {
      const pairRes = await fetch(`${apiRoute}/multisites/pair`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hubUrl: cleanHubUrl, pairingToken: cleanToken }),
      })
      const pairJson = (await pairRes.json().catch(() => null)) as Record<string, unknown> | null
      if (!pairRes.ok || !pairJson?.ok) {
        throw new Error(
          typeof pairJson?.error === 'string' ? pairJson.error : `HTTP ${pairRes.status}`,
        )
      }

      // Immediately trigger a signed heartbeat so telemetry & status populate in both Hub and Spoke
      const hbRes = await fetch(`${apiRoute}/multisites/heartbeat-now`, {
        method: 'POST',
        credentials: 'same-origin',
      })
      const hbJson = (await hbRes.json().catch(() => null)) as Record<string, unknown> | null

      setPairingTokenInput('')
      setReturnedTokenBanner(false)
      await loadStatus()

      if (hbRes.ok && hbJson?.sent) {
        setFeedback({ kind: 'success', text: t.pairSuccess })
        toast?.success?.(t.pairSuccess)
      } else {
        const msg = `${t.pairSuccessNoHb}${typeof hbJson?.error === 'string' ? ` (${hbJson.error})` : ''}`
        setFeedback({ kind: 'error', text: msg })
      }

      // Reload the admin document form so DB-updated masked fields reflect the new pairing state
      if (typeof window !== 'undefined') {
        setTimeout(() => {
          window.location.reload()
        }, 700)
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setFeedback({ kind: 'error', text: msg })
    } finally {
      setPairing(false)
    }
  }

  const handleHeartbeatNow = async () => {
    setSendingHb(true)
    setFeedback(null)
    try {
      const res = await fetch(`${apiRoute}/multisites/heartbeat-now`, {
        method: 'POST',
        credentials: 'same-origin',
      })
      const json = (await res.json().catch(() => null)) as Record<string, unknown> | null
      await loadStatus()
      if (res.ok && json?.sent) {
        setFeedback({ kind: 'success', text: t.heartbeatOk })
        toast?.success?.(t.heartbeatOk)
      } else {
        const errDetail = typeof json?.error === 'string' ? json.error : `HTTP ${res.status}`
        setFeedback({ kind: 'error', text: `${t.heartbeatErr} ${errDetail}` })
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setFeedback({ kind: 'error', text: `${t.heartbeatErr} ${msg}` })
    } finally {
      setSendingHb(false)
    }
  }

  const statusBadge = (() => {
    if (loadingStatus && !status) {
      return { text: t.statusLoading, color: 'var(--theme-elevation-600)', bg: 'var(--theme-elevation-100)' }
    }
    if (!status?.paired) {
      return {
        text: t.statusUnpaired,
        color: 'var(--theme-warning-500, #d97706)',
        bg: 'rgba(245, 158, 11, 0.12)',
      }
    }
    const label =
      status.source === 'env'
        ? t.statusEnv
        : status.source === 'config'
          ? t.statusConfig
          : t.statusDb
    return {
      text: label,
      color: 'var(--theme-success-500, #16a34a)',
      bg: 'rgba(34, 197, 94, 0.12)',
    }
  })()

  const pasteBtnStyle: React.CSSProperties = {
    position: 'absolute',
    insetInlineEnd: '0.35rem',
    top: '50%',
    transform: 'translateY(-50%)',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '1.85rem',
    height: '1.85rem',
    padding: 0,
    border: '1px solid transparent',
    borderRadius: 'var(--style-radius-s, 4px)',
    background: 'transparent',
    color: 'var(--theme-elevation-600)',
    cursor: 'pointer',
  }

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      style={{
        border: '1px solid var(--theme-elevation-200)',
        borderRadius: 'var(--style-radius-m, 8px)',
        background: 'var(--theme-elevation-50)',
        padding: '1rem 1.125rem',
        marginBottom: '1.25rem',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.6rem',
          marginBottom: '0.5rem',
        }}
      >
        <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>{t.title}</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.4rem' }}>
          {status?.paired && status.hubProvider ? (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.2rem 0.6rem',
                borderRadius: '999px',
                fontSize: '0.75rem',
                fontWeight: 600,
                color:
                  status.hubProvider === 'bunyaan-cloud'
                    ? 'var(--theme-success-600, #15803d)'
                    : 'var(--theme-elevation-700)',
                background:
                  status.hubProvider === 'bunyaan-cloud'
                    ? 'rgba(34, 197, 94, 0.12)'
                    : 'var(--theme-elevation-150)',
              }}
            >
              {status.hubProvider === 'bunyaan-cloud' ? <CloudIcon /> : null}
              <span>
                {status.hubProvider === 'bunyaan-cloud'
                  ? t.providerCloudBadge
                  : t.providerSelfHostedBadge}
              </span>
            </span>
          ) : null}

          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '0.2rem 0.6rem',
              borderRadius: '999px',
              fontSize: '0.75rem',
              fontWeight: 600,
              color: statusBadge.color,
              background: statusBadge.bg,
            }}
          >
            {statusBadge.text}
          </span>
        </div>
      </div>

      <p style={{ margin: '0 0 0.85rem 0', fontSize: '0.82rem', color: 'var(--theme-elevation-650)' }}>
        {t.subtitle}
      </p>

      {status?.source === 'env' ? (
        <div
          style={{
            marginBottom: '0.85rem',
            padding: '0.55rem 0.75rem',
            borderRadius: 'var(--style-radius-s, 6px)',
            background: 'var(--theme-elevation-100)',
            fontSize: '0.8rem',
            color: 'var(--theme-elevation-750)',
          }}
        >
          {t.envNote}
        </div>
      ) : status?.source === 'config' ? (
        <div
          style={{
            marginBottom: '0.85rem',
            padding: '0.55rem 0.75rem',
            borderRadius: 'var(--style-radius-s, 6px)',
            background: 'var(--theme-elevation-100)',
            fontSize: '0.8rem',
            color: 'var(--theme-elevation-750)',
          }}
        >
          {t.configNote}
        </div>
      ) : null}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
          gap: '0.6rem',
          marginBottom: '1rem',
        }}
      >
        <div style={{ fontSize: '0.8rem' }}>
          <div style={{ color: 'var(--theme-elevation-550)', fontSize: '0.72rem' }}>{t.activeHubLabel}</div>
          <code>{status?.hubUrl || '—'}</code>
        </div>
        <div style={{ fontSize: '0.8rem' }}>
          <div style={{ color: 'var(--theme-elevation-550)', fontSize: '0.72rem' }}>{t.activeSiteIdLabel}</div>
          <code>{status?.siteId || '—'}</code>
        </div>
        <div style={{ fontSize: '0.8rem' }}>
          <div style={{ color: 'var(--theme-elevation-550)', fontSize: '0.72rem' }}>{t.secretStatusLabel}</div>
          <span>{status?.hasSigningSecret ? t.secretConfigured : t.secretMissing}</span>
        </div>
        <div style={{ fontSize: '0.8rem' }}>
          <div style={{ color: 'var(--theme-elevation-550)', fontSize: '0.72rem' }}>{t.lastHeartbeatLabel}</div>
          <span>
            {status?.lastHeartbeatAt
              ? `${formatDateTime(status.lastHeartbeatAt)} (${status.lastHeartbeatStatus ?? 'ok'})`
              : '—'}
          </span>
        </div>
      </div>

      {status?.useDbConfig === false ? (
        <div
          style={{
            padding: '0.55rem 0.75rem',
            borderRadius: 'var(--style-radius-s, 6px)',
            background: 'var(--theme-elevation-100)',
            fontSize: '0.82rem',
            marginBottom: '0.75rem',
          }}
        >
          {t.dbDisabledNote}
        </div>
      ) : (
        <div
          style={{
            borderTop: '1px solid var(--theme-elevation-150)',
            paddingTop: '0.85rem',
          }}
        >
          <div style={{ fontWeight: 600, fontSize: '0.85rem', marginBottom: '0.6rem' }}>
            {t.quickPairTitle}
          </div>

          <div
            role="tablist"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.5rem',
              marginBottom: '0.85rem',
            }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={providerMode === 'self-hosted'}
              onClick={() => handleSelectMode('self-hosted')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.45rem 0.85rem',
                borderRadius: 'var(--style-radius-s, 6px)',
                border:
                  providerMode === 'self-hosted'
                    ? '1.5px solid var(--brand-500, #4f46e5)'
                    : '1px solid var(--theme-elevation-200)',
                background:
                  providerMode === 'self-hosted'
                    ? 'color-mix(in srgb, var(--brand-500, #4f46e5) 10%, var(--theme-bg))'
                    : 'var(--theme-bg)',
                color: 'var(--theme-text)',
                fontSize: '0.82rem',
                fontWeight: providerMode === 'self-hosted' ? 600 : 500,
                cursor: 'pointer',
              }}
            >
              <span>{t.tabSelfHostedLabel}</span>
              <span
                style={{
                  fontSize: '0.7rem',
                  fontWeight: 600,
                  padding: '0.1rem 0.45rem',
                  borderRadius: '999px',
                  background: 'rgba(34, 197, 94, 0.14)',
                  color: 'var(--theme-success-600, #15803d)',
                }}
              >
                {t.tabSelfHostedPill}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={providerMode === 'bunyaan-cloud'}
              onClick={() => handleSelectMode('bunyaan-cloud')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.45rem 0.85rem',
                borderRadius: 'var(--style-radius-s, 6px)',
                border:
                  providerMode === 'bunyaan-cloud'
                    ? '1.5px solid var(--brand-500, #4f46e5)'
                    : '1px solid var(--theme-elevation-200)',
                background:
                  providerMode === 'bunyaan-cloud'
                    ? 'color-mix(in srgb, var(--brand-500, #4f46e5) 10%, var(--theme-bg))'
                    : 'var(--theme-bg)',
                color: 'var(--theme-text)',
                fontSize: '0.82rem',
                fontWeight: providerMode === 'bunyaan-cloud' ? 600 : 500,
                cursor: 'pointer',
              }}
            >
              <CloudIcon />
              <span>{t.tabCloudLabel}</span>
              <span
                style={{
                  fontSize: '0.7rem',
                  fontWeight: 600,
                  padding: '0.1rem 0.45rem',
                  borderRadius: '999px',
                  background: 'var(--theme-elevation-150)',
                  color: 'var(--theme-elevation-700)',
                }}
              >
                {t.tabCloudPill}
              </span>
            </button>
          </div>

          {returnedTokenBanner ? (
            <div
              style={{
                marginBottom: '0.75rem',
                padding: '0.55rem 0.75rem',
                borderRadius: 'var(--style-radius-s, 6px)',
                background: 'rgba(34, 197, 94, 0.12)',
                color: 'var(--theme-success-600, #15803d)',
                fontSize: '0.8rem',
                fontWeight: 500,
              }}
            >
              {t.returnedTokenNotice}
            </div>
          ) : null}

          {providerMode === 'bunyaan-cloud' ? (
            <div
              style={{
                marginBottom: '0.85rem',
                padding: '0.8rem 0.9rem',
                borderRadius: 'var(--style-radius-s, 6px)',
                border: '1px solid color-mix(in srgb, var(--brand-500, #4f46e5) 28%, var(--theme-elevation-200))',
                background: 'color-mix(in srgb, var(--brand-500, #4f46e5) 6%, var(--theme-bg))',
              }}
            >
              <div style={{ fontWeight: 600, fontSize: '0.84rem', marginBottom: '0.3rem' }}>
                {t.cloudCardTitle}
              </div>
              <p style={{ margin: '0 0 0.55rem 0', fontSize: '0.79rem', color: 'var(--theme-elevation-700)' }}>
                {t.cloudCardDesc}
              </p>
              <div
                style={{
                  fontSize: '0.77rem',
                  color: 'var(--theme-elevation-750)',
                  marginBottom: '0.65rem',
                  lineHeight: 1.55,
                }}
              >
                <div style={{ fontWeight: 600 }}>{t.cloudStepsTitle}</div>
                <div>{t.cloudStep1}</div>
                <div>{t.cloudStep2}</div>
                <div>{t.cloudStep3}</div>
              </div>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.65rem',
                }}
              >
                <div style={{ fontSize: '0.76rem', color: 'var(--theme-elevation-650)' }}>
                  <span>{t.cloudTargetLabel}: </span>
                  <code>{BUNYAAN_CLOUD_HUB_URL}</code>
                </div>
                <a
                  href={cloudConnectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn--style-secondary btn--size-small"
                  style={{ margin: 0, textDecoration: 'none' }}
                >
                  {t.cloudConnectCta}
                </a>
              </div>
            </div>
          ) : (
            <div
              style={{
                marginBottom: '0.85rem',
                padding: '0.6rem 0.75rem',
                borderRadius: 'var(--style-radius-s, 6px)',
                background: 'var(--theme-elevation-100)',
                fontSize: '0.79rem',
                color: 'var(--theme-elevation-750)',
              }}
            >
              {t.selfHostedInfo}
            </div>
          )}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns:
                providerMode === 'self-hosted' ? 'repeat(auto-fit, minmax(240px, 1fr))' : '1fr',
              gap: '0.75rem',
              marginBottom: '0.75rem',
            }}
          >
            {providerMode === 'self-hosted' ? (
              <div>
                <label
                  htmlFor="multisites-quick-pair-hub-url"
                  style={{ display: 'block', fontSize: '0.78rem', fontWeight: 500, marginBottom: '0.25rem' }}
                >
                  {t.hubUrlInputLabel}
                </label>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <input
                    id="multisites-quick-pair-hub-url"
                    type="url"
                    value={hubUrlInput}
                    onChange={(e) => setHubUrlInput(e.target.value)}
                    placeholder={t.hubUrlPlaceholder}
                    style={{
                      width: '100%',
                      padding: '0.45rem 0.65rem',
                      paddingInlineEnd: '2.4rem',
                      borderRadius: 'var(--style-radius-s, 4px)',
                      border: '1px solid var(--theme-elevation-250)',
                      background: 'var(--theme-input-bg, var(--theme-bg))',
                      color: 'var(--theme-text)',
                      fontSize: '0.85rem',
                    }}
                  />
                  <button
                    type="button"
                    title={t.pasteBtn}
                    aria-label={t.pasteBtn}
                    onClick={() => void handlePasteInto('hubUrl')}
                    style={{
                      ...pasteBtnStyle,
                      color:
                        pastedWhich === 'hubUrl'
                          ? 'var(--theme-success-500, #16a34a)'
                          : 'var(--theme-elevation-600)',
                    }}
                  >
                    {pastedWhich === 'hubUrl' ? <CheckIcon /> : <PasteIcon />}
                  </button>
                </div>
              </div>
            ) : null}

            <div>
              <label
                htmlFor="multisites-quick-pair-token"
                style={{ display: 'block', fontSize: '0.78rem', fontWeight: 500, marginBottom: '0.25rem' }}
              >
                {t.tokenInputLabel}
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input
                  id="multisites-quick-pair-token"
                  type="text"
                  value={pairingTokenInput}
                  onChange={(e) => setPairingTokenInput(e.target.value)}
                  placeholder={t.tokenPlaceholder}
                  autoComplete="off"
                  style={{
                    width: '100%',
                    padding: '0.45rem 0.65rem',
                    paddingInlineEnd: '2.4rem',
                    borderRadius: 'var(--style-radius-s, 4px)',
                    border: '1px solid var(--theme-elevation-250)',
                    background: 'var(--theme-input-bg, var(--theme-bg))',
                    color: 'var(--theme-text)',
                    fontSize: '0.85rem',
                  }}
                />
                <button
                  type="button"
                  title={t.pasteBtn}
                  aria-label={t.pasteBtn}
                  onClick={() => void handlePasteInto('token')}
                  style={{
                    ...pasteBtnStyle,
                    color:
                      pastedWhich === 'token'
                        ? 'var(--theme-success-500, #16a34a)'
                        : 'var(--theme-elevation-600)',
                  }}
                >
                  {pastedWhich === 'token' ? <CheckIcon /> : <PasteIcon />}
                </button>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn btn--style-primary btn--size-small"
              disabled={pairing}
              onClick={() => void handlePair()}
              style={{ margin: 0 }}
            >
              {pairing
                ? t.pairingBtn
                : providerMode === 'bunyaan-cloud'
                  ? t.pairCloudBtn
                  : t.pairSelfHostedBtn}
            </button>
            <button
              type="button"
              className="btn btn--style-secondary btn--size-small"
              disabled={sendingHb || !status?.paired}
              onClick={() => void handleHeartbeatNow()}
              style={{ margin: 0 }}
            >
              {sendingHb ? t.heartbeatingBtn : t.heartbeatBtn}
            </button>
          </div>
        </div>
      )}

      {feedback ? (
        <div
          style={{
            marginTop: '0.75rem',
            padding: '0.55rem 0.75rem',
            borderRadius: 'var(--style-radius-s, 6px)',
            background:
              feedback.kind === 'success'
                ? 'var(--theme-success-50, rgba(34, 197, 94, 0.1))'
                : 'var(--theme-error-100, rgba(239, 68, 68, 0.1))',
            color:
              feedback.kind === 'success'
                ? 'var(--theme-success-500, #16a34a)'
                : 'var(--theme-error-500, #dc2626)',
            fontSize: '0.82rem',
          }}
        >
          {feedback.text}
        </div>
      ) : null}
    </div>
  )
}

export default AgentPairingPanel
