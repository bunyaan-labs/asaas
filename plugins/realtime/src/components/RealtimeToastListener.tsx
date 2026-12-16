'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import {
  getNotificationClientConfigAction,
  getLatestAlertsSinceAction,
} from '../actions/alerts.action'
import { resolveAdminLocale } from '../admin/constants'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface DropdownAlertItem {
  id: string | number
  title: string
  description?: string | null
  priority: '1' | '2' | '3' | '4' | '5'
  classification?: 'info' | 'warning' | 'danger'
  url?: string | null
  seen?: boolean
  isDismissible?: boolean
  createdAt: string
}

export interface RealtimeToastListenerProps {
  /** Duration in ms to display the toast. Defaults to 12000 (12 seconds). */
  durationMs?: number
  /** Whether to play the notification chime sound on incoming alert. Defaults to true. */
  enableSound?: boolean
  /** Callback when the user clicks the toast URL / action. */
  onToastClick?: (alert: DropdownAlertItem) => void
  /** Callback when any new alert is received (useful to synchronize bell badge & state). */
  onAlertReceived?: (alert: DropdownAlertItem) => void
  /** Explicit locale override ('en' | 'ar'). Defaults to auto-detection. */
  locale?: string
  /** Whether to suppress rendering the visual toast while still keeping the listener active. Defaults to false. */
  suppressToast?: boolean
}

// ─── Synthesized Web Audio Notification Chime ─────────────────────────────────

let sharedAudioCtx: AudioContext | null = null
let audioUnlockAttached = false

function getSharedAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext
  if (!AudioCtx) return null
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx()
  }
  return sharedAudioCtx
}

function ensureAudioUnlocked(): void {
  if (typeof window === 'undefined' || audioUnlockAttached) return
  audioUnlockAttached = true

  const unlock = () => {
    try {
      const ctx = getSharedAudioContext()
      if (ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        void ctx.resume().catch(() => {})
      }
    } catch {
      // Ignore audio unlock errors
    }
    window.removeEventListener('pointerdown', unlock, true)
    window.removeEventListener('keydown', unlock, true)
  }

  window.addEventListener('pointerdown', unlock, true)
  window.addEventListener('keydown', unlock, true)
}

export function playNotificationChime(): void {
  try {
    const ctx = getSharedAudioContext()
    if (!ctx) return

    const scheduleTones = () => {
      try {
        const now = ctx.currentTime

        // Tone 1: 587.33 Hz (D5)
        const osc1 = ctx.createOscillator()
        const gain1 = ctx.createGain()
        osc1.type = 'sine'
        osc1.frequency.setValueAtTime(587.33, now)
        gain1.gain.setValueAtTime(0.12, now)
        gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.3)
        osc1.connect(gain1)
        gain1.connect(ctx.destination)
        osc1.start(now)
        osc1.stop(now + 0.3)

        // Tone 2: 880 Hz (A5)
        const osc2 = ctx.createOscillator()
        const gain2 = ctx.createGain()
        osc2.type = 'sine'
        osc2.frequency.setValueAtTime(880, now + 0.12)
        gain2.gain.setValueAtTime(0.15, now + 0.12)
        gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.5)
        osc2.connect(gain2)
        gain2.connect(ctx.destination)
        osc2.start(now + 0.12)
        osc2.stop(now + 0.5)
      } catch {
        // Safely ignore oscillator scheduling errors
      }
    }

    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      void ctx
        .resume()
        .then(scheduleTones)
        .catch(() => {})
    } else {
      scheduleTones()
    }
  } catch {
    // Autoplay restrictions before user gesture — safely ignored
  }
}

// ─── Live Toast Banner Component ──────────────────────────────────────────────

export interface LiveToastBannerProps {
  alert: DropdownAlertItem
  onClose: () => void
  isArabic: boolean
  durationMs?: number
  onClick?: (alert: DropdownAlertItem) => void
}

export function LiveToastBanner({
  alert,
  onClose,
  isArabic,
  durationMs = 12000,
  onClick,
}: LiveToastBannerProps) {
  const [isPaused, setIsPaused] = useState<boolean>(false)
  const remainingTimeRef = useRef<number>(durationMs)
  const startTimeRef = useRef<number>(Date.now())
  const timerRef = useRef<NodeJS.Timeout | null>(null)
  const [mounted, setMounted] = useState<boolean>(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const startTimer = useCallback(() => {
    startTimeRef.current = Date.now()
    timerRef.current = setTimeout(() => {
      onClose()
    }, remainingTimeRef.current)
  }, [onClose])

  const pauseTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
      const elapsed = Date.now() - startTimeRef.current
      remainingTimeRef.current = Math.max(0, remainingTimeRef.current - elapsed)
    }
  }, [])

  useEffect(() => {
    startTimer()
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [startTimer])

  const handleMouseEnter = () => {
    setIsPaused(true)
    pauseTimer()
  }

  const handleMouseLeave = () => {
    setIsPaused(false)
    startTimer()
  }

  if (!mounted || typeof document === 'undefined') return null

  const isCritical = alert.classification === 'danger' || alert.priority === '1'
  const isWarning = alert.classification === 'warning' || alert.priority === '2'
  const accentColor = isCritical
    ? 'var(--theme-error-500, #ef4444)'
    : isWarning
      ? 'var(--theme-warning-500, #f59e0b)'
      : 'var(--theme-success-500, var(--primary, #10b981))'

  const handleLinkClick = () => {
    onClick?.(alert)
    onClose()
  }

  const toastContent = (
    <aside
      className="admin-live-toast-alert"
      role="status"
      aria-live="polite"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      style={{
        position: 'fixed',
        bottom: '1.5rem',
        right: isArabic ? 'auto' : '1.5rem',
        left: isArabic ? '1.5rem' : 'auto',
        maxWidth: '420px',
        width: 'calc(100vw - 3rem)',
        backgroundColor: 'var(--theme-elevation-50, var(--surface, #ffffff))',
        color: 'var(--theme-text, var(--text-primary, #0f172a))',
        border: '1px solid var(--theme-elevation-200, var(--border, #e2e8f0))',
        borderLeft: isArabic ? 'none' : `4px solid ${accentColor}`,
        borderRight: isArabic ? `4px solid ${accentColor}` : 'none',
        borderRadius: '0.75rem',
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.15), 0 8px 10px -6px rgba(0, 0, 0, 0.08)',
        padding: '1.125rem 1.25rem 1.25rem',
        display: 'flex',
        alignItems: 'flex-start',
        gap: '0.875rem',
        zIndex: 9999999,
        animation: 'adminToastSlideUp 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        overflow: 'hidden',
        direction: isArabic ? 'rtl' : 'ltr',
        backdropFilter: 'blur(8px)',
      }}
    >
      <span style={{ fontSize: '1.5rem', lineHeight: 1, marginTop: '2px', flexShrink: 0 }}>
        {isCritical ? '🚨' : isWarning ? '⚠️' : '🔔'}
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontWeight: 700,
            fontSize: '0.875rem',
            color: 'var(--theme-text, var(--text-primary, #0f172a))',
            marginBottom: '4px',
            lineHeight: 1.35,
          }}
        >
          {alert.title}
        </div>
        {alert.description && (
          <div
            style={{
              fontSize: '0.8125rem',
              color: 'var(--theme-elevation-600, var(--text-secondary, #64748b))',
              lineHeight: 1.45,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
            }}
          >
            {alert.description}
          </div>
        )}
        {alert.url && (
          <a
            href={alert.url}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              marginTop: '0.625rem',
              fontSize: '0.8125rem',
              color: 'var(--theme-primary-500, var(--primary, #2563eb))',
              fontWeight: 600,
              textDecoration: 'none',
              cursor: 'pointer',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.textDecoration = 'underline')}
            onMouseLeave={(e) => (e.currentTarget.style.textDecoration = 'none')}
            onClick={handleLinkClick}
          >
            {isArabic ? 'عرض التفاصيل ←' : 'View details →'}
          </a>
        )}
      </div>
      <button
        type="button"
        onClick={onClose}
        style={{
          background: 'transparent',
          border: 'none',
          color: 'var(--theme-elevation-400, #94a3b8)',
          cursor: 'pointer',
          padding: '4px',
          fontSize: '1.125rem',
          lineHeight: 1,
          borderRadius: '4px',
          flexShrink: 0,
          transition: 'color 0.15s ease',
        }}
        onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--theme-text, #0f172a)')}
        onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--theme-elevation-400, #94a3b8)')}
        aria-label="Close"
      >
        ✕
      </button>

      {/* Countdown progress indicator bar */}
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: '3px',
          backgroundColor: 'var(--theme-elevation-150, rgba(0, 0, 0, 0.06))',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: '100%',
            backgroundColor: accentColor,
            width: '100%',
            animation: `adminToastProgress ${durationMs}ms linear forwards`,
            animationPlayState: isPaused ? 'paused' : 'running',
            transformOrigin: isArabic ? 'right' : 'left',
          }}
        />
      </div>

      <style>{`
        @keyframes adminToastSlideUp {
          from {
            transform: translateY(100%);
            opacity: 0;
          }
          to {
            transform: translateY(0);
            opacity: 1;
          }
        }
        @keyframes adminToastProgress {
          from {
            transform: scaleX(1);
          }
          to {
            transform: scaleX(0);
          }
        }
      `}</style>
    </aside>
  )

  return createPortal(toastContent, document.body)
}

// ─── Module-Level Persistent WebSocket & Listener Registry ───────────────────
// subscribers, globalSeenAlertIds, and globalRecentFingerprints are intentionally
// module-level constants — they coordinate across component instances and do not
// need reference-counting.
const subscribers = new Set<(data: any) => void>()
const globalSeenAlertIds = new Set<string>()
const globalRecentFingerprints = new Map<string, number>()

// ─── Reference-Counted Singleton Connection Manager ───────────────────────────
// Tracks how many component instances are mounted. When the last one unmounts
// (refCount reaches 0), the Pusher connection is cleanly disconnected.
const connectionManager = {
  instance: null as any,
  configKey: '',
  channels: [] as any[],
  refCount: 0,
  _isInitializing: false,

  async acquire(rawConfig: any): Promise<void> {
    this.refCount++
    if (this._isInitializing) return
    this._isInitializing = true

    try {
      if (!rawConfig) {
        if (this.instance) {
          try {
            this.instance.disconnect()
          } catch {}
          this.instance = null
          this.channels = []
          this.configKey = ''
        }
        return
      }

      const channelsList: string[] = Array.from(
        new Set(
          ((rawConfig.channels as unknown[]) || []).filter(
            (ch): ch is string => typeof ch === 'string' && ch.length > 0,
          ),
        ),
      )
      const configKey = JSON.stringify({
        wsHost: rawConfig.wsHost,
        wsPort: rawConfig.wsPort,
        wsAppKey: rawConfig.wsAppKey,
        forceTLS: rawConfig.forceTLS,
        cluster: rawConfig.cluster,
        channels: channelsList,
      })

      // Reuse the existing connection if config hasn't changed
      if (this.instance && this.configKey === configKey && this.channels.length > 0) {
        return
      }

      const PusherModule = await import('pusher-js')
      const Pusher = (PusherModule as any).default || PusherModule

      if (this.instance) {
        try {
          this.instance.disconnect()
        } catch {}
        this.channels = []
      }

      this.instance = new Pusher(rawConfig.wsAppKey, {
        wsHost: rawConfig.wsHost,
        wsPort: rawConfig.wsPort,
        wssPort: rawConfig.wsPort,
        forceTLS: rawConfig.forceTLS,
        disableStats: true,
        enabledTransports: ['ws', 'wss'],
        cluster: rawConfig.cluster || 'mt1',
        authEndpoint: rawConfig.authEndpoint,
        channelAuthorization: {
          endpoint: rawConfig.authEndpoint,
          transport: 'ajax',
        },
      })
      this.configKey = configKey

      this.instance.connection?.bind?.('error', (err: unknown) => {
        console.warn('[RealtimeToastListener] WebSocket connection error:', err)
      })

      const handleBoundEvent = (eventName: string, rawData: any) => {
        if (eventName.startsWith('pusher:') || eventName.startsWith('pusher_internal:')) {
          return
        }
        let data = rawData
        if (typeof data === 'string') {
          try {
            data = JSON.parse(data)
          } catch {}
        }
        subscribers.forEach((sub) => sub(data))
      }

      this.channels = channelsList.map((channelName: string) => {
        const ch = this.instance.subscribe(channelName)
        ch.bind('pusher:subscription_error', (err: unknown) => {
          console.warn(
            `[RealtimeToastListener] Subscription error on channel "${channelName}":`,
            err,
          )
        })
        ch.bind_global(handleBoundEvent)
        return ch
      })
    } catch (err) {
      console.warn('[RealtimeToastListener] WebSocket client initialization error:', err)
    } finally {
      this._isInitializing = false
    }
  },

  isConnected(): boolean {
    return this.instance?.connection?.state === 'connected'
  },

  release(): void {
    this.refCount--
    if (this.refCount === 0) {
      if (this.instance) {
        try {
          this.instance.disconnect()
        } catch {}
        this.instance = null
      }
      this.channels = []
      this.configKey = ''
    }
  },
}

const CLIENT_CONFIG_CACHE_TTL_MS = 60_000
const RECONCILE_COOLDOWN_MS = 15_000
const RECONCILE_INTERVAL_MS = 120_000

let cachedClientConfig: { value: unknown; expiresAt: number } | null = null
let inflightClientConfig: Promise<unknown> | null = null
let lastReconcileAt = 0
let reconcileInFlight: Promise<void> | null = null

async function getCachedNotificationClientConfig(): Promise<unknown> {
  const now = Date.now()
  if (cachedClientConfig && cachedClientConfig.expiresAt > now) {
    return cachedClientConfig.value
  }
  if (inflightClientConfig) {
    return inflightClientConfig
  }
  inflightClientConfig = getNotificationClientConfigAction()
    .then((config) => {
      cachedClientConfig = {
        value: config,
        expiresAt: Date.now() + CLIENT_CONFIG_CACHE_TTL_MS,
      }
      return config
    })
    .finally(() => {
      inflightClientConfig = null
    })
  return inflightClientConfig
}

function getAlertFingerprint(data: any): string | null {
  if (!data || typeof data !== 'object') return null
  if (data.dedupKey) return String(data.dedupKey)

  const refObj = data.reference && typeof data.reference === 'object' ? data.reference : null
  const refRelation = refObj?.relationTo ? String(refObj.relationTo) : ''
  const refValue = refObj?.value !== undefined && refObj?.value !== null ? String(refObj.value) : ''
  const alertType = data.alertType ? String(data.alertType) : ''

  if (alertType && refValue) {
    return `${alertType}:${refRelation ? `${refRelation}:` : ''}${refValue}`
  }

  return null
}

function isAlertSeenRecently(data: any, localSeenIds: Set<string>): boolean {
  const rawId = data?.id ? String(data.id) : null
  if (rawId && (globalSeenAlertIds.has(rawId) || localSeenIds.has(rawId))) {
    return true
  }

  const fingerprint = getAlertFingerprint(data)
  if (fingerprint) {
    const expiresAt = globalRecentFingerprints.get(fingerprint)
    if (expiresAt && expiresAt > Date.now()) {
      return true
    }
    if (expiresAt) {
      globalRecentFingerprints.delete(fingerprint)
    }
  }

  return false
}

function markAlertAsSeen(data: any, localSeenIds: Set<string>): void {
  const rawId = data?.id ? String(data.id) : null
  if (rawId) {
    globalSeenAlertIds.add(rawId)
    localSeenIds.add(rawId)
  }

  const fingerprint = getAlertFingerprint(data)
  if (fingerprint) {
    globalRecentFingerprints.set(fingerprint, Date.now() + 2 * 60 * 1000)
  }
}

// ─── Main Component: RealtimeToastListener ────────────────────────────────────

export const RealtimeToastListener: React.FC<RealtimeToastListenerProps> = ({
  durationMs = 12000,
  enableSound = true,
  onToastClick,
  onAlertReceived,
  locale: propLocale,
  suppressToast = false,
}) => {
  const [liveToast, setLiveToast] = useState<DropdownAlertItem | null>(null)
  const [locale, setLocale] = useState<string>('en')

  const lastAlertTimestampRef = useRef<string>(new Date().toISOString())
  const seenAlertIdsRef = useRef<Set<string>>(new Set())

  // Resolve locale
  useEffect(() => {
    setLocale(resolveAdminLocale(propLocale))
  }, [propLocale])

  const isArabic = locale.toLowerCase().startsWith('ar')

  // Core handler for new incoming data (from WebSocket, CustomEvent, or Reconciler)
  const handleIncomingData = useCallback(
    (data: any) => {
      if (isAlertSeenRecently(data, seenAlertIdsRef.current)) {
        return // Already processed, skip duplicate
      }
      markAlertAsSeen(data, seenAlertIdsRef.current)

      // Always advance the reconciliation watermark to current time so we never roll back to past document dates
      lastAlertTimestampRef.current = new Date().toISOString()

      const rawId = data?.id ? String(data.id) : null
      const isContact =
        data?.alertType === 'contact_submitted' ||
        data?.reference?.relationTo === 'contacts' ||
        data?.relationTo === 'contacts'

      const alertTitle =
        data?.title ||
        (isContact && data?.name ? `New Contact Submission: ${data.name}` : 'New Notification')
      const alertDesc =
        data?.description || data?.subject || data?.message || 'A new event occurred.'
      const alertUrl =
        data?.url || (isContact && data?.id ? `/admin/collections/contacts/${data.id}` : null)

      const incomingAlert: DropdownAlertItem = {
        id: rawId || String(Date.now()),
        title: alertTitle,
        description: alertDesc,
        priority: data?.priority || '3',
        classification: data?.classification || 'info',
        url: alertUrl,
        seen: false,
        isDismissible: true,
        createdAt: data?.createdAt || new Date().toISOString(),
      }

      if (enableSound) {
        playNotificationChime()
      }

      if (!suppressToast) {
        setLiveToast(incomingAlert)
      }

      onAlertReceived?.(incomingAlert)

      // Broadcast output event for decoupled UI components (e.g. storefront Header bell)
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('realtime:alert', { detail: incomingAlert }))
      }
    },
    [enableSound, suppressToast, onAlertReceived],
  )

  // Smart Reconciler: catches any alerts missed while disconnected or tab was in background
  const reconcileMissedAlerts = useCallback(async () => {
    const now = Date.now()
    if (now - lastReconcileAt < RECONCILE_COOLDOWN_MS) {
      return
    }
    if (reconcileInFlight) {
      return reconcileInFlight
    }
    lastReconcileAt = now
    reconcileInFlight = (async () => {
      try {
        const fetchSince = lastAlertTimestampRef.current
        // Advance watermark immediately to prevent overlapping reconciliation calls from using old timestamp
        lastAlertTimestampRef.current = new Date().toISOString()

        const res = await getLatestAlertsSinceAction(fetchSince)
        if (res?.docs && res.docs.length > 0) {
          const unseen = res.docs.filter(
            (doc: any) => !isAlertSeenRecently(doc, seenAlertIdsRef.current),
          )
          if (unseen.length > 0) {
            // Mark older missed docs seen so reconciler won't spam multiple toasts at once
            for (const olderDoc of unseen.slice(1)) {
              markAlertAsSeen(olderDoc, seenAlertIdsRef.current)
            }
            handleIncomingData(unseen[0])
          }
        }
      } catch {
        // Gracefully swallow network blip
      } finally {
        reconcileInFlight = null
      }
    })()
    return reconcileInFlight
  }, [handleIncomingData])

  // WebSocket Subscription + Window Events + Reconciler
  useEffect(() => {
    ensureAudioUnlocked()
    subscribers.add(handleIncomingData)

    const handleCustomEvent = (e: Event) => {
      const customEvent = e as CustomEvent<DropdownAlertItem>
      if (customEvent.detail) {
        handleIncomingData(customEvent.detail)
      }
    }

    window.addEventListener('asaas:alert:new', handleCustomEvent)
    window.addEventListener('payload:alert:create', handleCustomEvent)

    // Reconcile missed notifications when user switches back to this tab
    const handleVisibilityOrFocus = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        void reconcileMissedAlerts()
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityOrFocus)
    window.addEventListener('focus', handleVisibilityOrFocus)

    // Note: Past alerts are already reflected in the Notification Bell badge.
    // We intentionally do not fire reconcileMissedAlerts on initial mount to avoid
    // flashing historical alerts as live toasts.

    // Initialize or reuse persistent WebSocket connection via the reference-counted manager
    const initPusher = async () => {
      const config = await getCachedNotificationClientConfig()
      await connectionManager.acquire(config)
    }

    void initPusher()

    // Fallback reconciliation loop (runs every 2 minutes only while tab is visible and WS is not connected)
    const interval = setInterval(() => {
      if (
        (typeof document === 'undefined' || document.visibilityState === 'visible') &&
        !connectionManager.isConnected()
      ) {
        void reconcileMissedAlerts()
      }
    }, RECONCILE_INTERVAL_MS)

    return () => {
      subscribers.delete(handleIncomingData)
      window.removeEventListener('asaas:alert:new', handleCustomEvent)
      window.removeEventListener('payload:alert:create', handleCustomEvent)
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus)
      window.removeEventListener('focus', handleVisibilityOrFocus)
      clearInterval(interval)
      // Release our reference to the shared connection; disconnects when last instance unmounts
      connectionManager.release()
    }
  }, [handleIncomingData, reconcileMissedAlerts])

  if (!liveToast || suppressToast) {
    return null
  }

  return (
    <LiveToastBanner
      alert={liveToast}
      onClose={() => setLiveToast(null)}
      isArabic={isArabic}
      durationMs={durationMs}
      onClick={onToastClick}
    />
  )
}

export default RealtimeToastListener
