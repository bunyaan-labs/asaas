'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { FleetSummaryTotals } from '../../types'

export interface ManagedSiteSummaryItem {
  id: string | number
  name: string
  siteId: string
  url: string
  thumbnailUrl?: string | null
  environment: 'production' | 'staging' | 'development'
  clientGroup?: string | null
  status: 'online' | 'degraded' | 'offline' | 'maintenance' | 'paused' | 'pending'
  lastSeenAt?: string | null
  lastLatencyMs?: number | null
  sslExpiresAt?: string | null
  sslDaysRemaining?: number | null
  ssoEnabled?: boolean
  installedVersions?: Record<string, any> | null
  versionStatus?: 'up_to_date' | 'outdated' | 'advisory' | 'unknown'
  securityScore?: number
  openPostureIssues?: number
  openIncidents?: number
  latestSummary?: Record<string, any> | null
}

export interface LivePresenceMember {
  id: string
  email?: string
}

export interface LiveSnapshotData {
  serverTime: string
  isReconnectDiff?: boolean
  realtimeCloudActive: boolean
  notificationMode?: 'bunyaan-realtime-cloud' | 'smtp-email-only'
  subscriptionStatus?: string
  realtimeReason?: string
  wsConfig?: {
    wsHost: string
    wsPort: number
    wsAppKey: string
    forceTLS: boolean
    cluster: string
    authEndpoint: string
    channels: string[]
  } | null
  fleetTotals: FleetSummaryTotals
  sites: ManagedSiteSummaryItem[]
  recentEvents: Array<Record<string, any>>
  openIncidents: Array<Record<string, any>>
}

export type LiveConnectionMode = 'connecting' | 'live' | 'polling'

export interface UseMultisitesLiveOptions {
  apiBase?: string
  initialSnapshot?: LiveSnapshotData | null
  pollIntervalMs?: number
  redirectOnAuthError?: boolean
  loginPath?: string
}

function safeParsePayload(payloadData: unknown): any {
  if (typeof payloadData !== 'string') return payloadData
  try {
    return JSON.parse(payloadData)
  } catch {
    return null
  }
}

function deriveAdminLoginPath(pathname: string): string {
  const cleanPath = (pathname || '').trim()
  const idx = cleanPath.indexOf('/multisites')
  if (idx > 0) {
    return `${cleanPath.slice(0, idx).replace(/\/+$/, '')}/login`
  }
  if (idx === 0) {
    return '/login'
  }
  return '/admin/login'
}

export function useMultisitesLive(options: UseMultisitesLiveOptions = {}) {
  const apiBase = (options.apiBase || '/api').replace(/\/+$/, '')
  const pollIntervalMs = options.pollIntervalMs ?? 15_000

  const [snapshot, setSnapshot] = useState<LiveSnapshotData | null>(options.initialSnapshot ?? null)
  const [loading, setLoading] = useState(!options.initialSnapshot)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [connectionMode, setConnectionMode] = useState<LiveConnectionMode>(
    options.initialSnapshot?.realtimeCloudActive ? 'connecting' : 'polling',
  )
  const [changedKeys, setChangedKeys] = useState<Record<string, number>>({})
  const [presenceMembers, setPresenceMembers] = useState<LivePresenceMember[]>([])
  const [streamPaused, setStreamPaused] = useState(false)
  const [bufferedEvents, setBufferedEvents] = useState<Array<Record<string, any>>>([])

  const streamPausedRef = useRef(streamPaused)
  streamPausedRef.current = streamPaused
  const redirectOnAuthErrorRef = useRef(Boolean(options.redirectOnAuthError))
  redirectOnAuthErrorRef.current = Boolean(options.redirectOnAuthError)
  const loginPathRef = useRef(options.loginPath)
  loginPathRef.current = options.loginPath
  const lastServerTimeRef = useRef<string | null>(options.initialSnapshot?.serverTime ?? null)
  const hasAutoPolledPendingRef = useRef(false)

  const markKeysChanged = useCallback((keys: string[]) => {
    const now = Date.now()
    setChangedKeys((prev) => {
      const next = { ...prev }
      for (const k of keys) next[k] = now
      return next
    })
    setTimeout(() => {
      const cutoff = Date.now() - 1350
      setChangedKeys((prev) => {
        const cleaned: Record<string, number> = {}
        for (const [k, ts] of Object.entries(prev)) {
          if (ts > cutoff) cleaned[k] = ts
        }
        return cleaned
      })
    }, 1500)
  }, [])

  const fetchSnapshot = useCallback(
    async (sinceIso?: string | null, fetchOpts?: { poll?: boolean; siteId?: string | number }) => {
      try {
        const params = new URLSearchParams()
        if (sinceIso) params.set('since', sinceIso)
        if (fetchOpts?.poll) params.set('poll', '1')
        if (
          fetchOpts?.siteId !== undefined &&
          fetchOpts?.siteId !== null &&
          String(fetchOpts.siteId).trim()
        ) {
          params.set('siteId', String(fetchOpts.siteId).trim())
        }
        const qs = params.toString() ? `?${params.toString()}` : ''
        const res = await fetch(`${apiBase}/multisites/hub/live-snapshot${qs}`, {
          credentials: 'same-origin',
          cache: 'no-store',
        })
        if (!res.ok) {
          if (
            (res.status === 401 || res.status === 403) &&
            redirectOnAuthErrorRef.current &&
            typeof window !== 'undefined'
          ) {
            const loginBase = loginPathRef.current || deriveAdminLoginPath(window.location.pathname)
            if (!window.location.pathname.endsWith('/login')) {
              const target = `${window.location.pathname}${window.location.search}`
              window.location.assign(`${loginBase}?redirect=${encodeURIComponent(target)}`)
              return
            }
          }
          throw new Error(`HTTP ${res.status}`)
        }
        const data = (await res.json()) as LiveSnapshotData
        lastServerTimeRef.current = data.serverTime

        setSnapshot((prev) => {
          if (!prev || !data.isReconnectDiff) return data
          const existingIds = new Set(prev.recentEvents.map((e) => String(e.id)))
          const newEvents = data.recentEvents.filter((e) => !existingIds.has(String(e.id)))
          return {
            ...data,
            recentEvents: [...newEvents, ...prev.recentEvents].slice(0, 100),
          }
        })
        setError(null)

        if (
          !fetchOpts?.poll &&
          !hasAutoPolledPendingRef.current &&
          Array.isArray(data.sites) &&
          data.sites.some((s) => s.status === 'pending')
        ) {
          hasAutoPolledPendingRef.current = true
          void fetchSnapshot(null, { poll: true })
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load fleet snapshot')
      } finally {
        setLoading(false)
      }
    },
    [apiBase],
  )

  const flushBufferedEvents = useCallback(() => {
    setBufferedEvents((pending) => {
      if (pending.length === 0) return pending
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              recentEvents: [...pending, ...prev.recentEvents].slice(0, 100),
            }
          : prev,
      )
      return []
    })
  }, [])

  const toggleStreamPaused = useCallback(() => {
    setStreamPaused((prev) => {
      const next = !prev
      if (!next) {
        setTimeout(() => flushBufferedEvents(), 0)
      }
      return next
    })
  }, [flushBufferedEvents])

  // Initial load & viewer-ping heartbeat for 30s active-visitor pulses on spokes
  useEffect(() => {
    void fetchSnapshot(null)

    const sendPing = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      void fetch(`${apiBase}/multisites/hub/viewer-ping`, {
        method: 'POST',
        credentials: 'same-origin',
      }).catch(() => {})
    }

    sendPing()
    const pingTimer = setInterval(sendPing, 30_000)
    // Cleanup: cancels the ping interval on unmount or dependency change to prevent stale timers and memory leaks
    return () => clearInterval(pingTimer)
  }, [apiBase, fetchSnapshot])

  // Visibility-aware polling whenever connectionMode is 'polling' (no Cloud WS OR WS disconnected)
  useEffect(() => {
    if (connectionMode !== 'polling') return

    const pollTimer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      void fetchSnapshot(null)
    }, pollIntervalMs)

    const onVisibility = () => {
      if (document.visibilityState === 'visible') void fetchSnapshot(null)
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility)
    }

    return () => {
      clearInterval(pollTimer)
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility)
      }
    }
  }, [connectionMode, fetchSnapshot, pollIntervalMs])

  // Bunyaan Realtime Cloud WebSocket subscription
  useEffect(() => {
    const wsConfig = snapshot?.realtimeCloudActive ? snapshot.wsConfig : null
    if (!wsConfig) {
      setConnectionMode('polling')
      return
    }

    let cancelled = false
    let pusherInstance: any = null
    let wasDisconnected = false

    const connect = async () => {
      try {
        setConnectionMode('connecting')
        const pusherMod: any = await import('pusher-js')
        const PusherClass = pusherMod.default ?? pusherMod
        if (cancelled) return

        pusherInstance = new PusherClass(wsConfig.wsAppKey, {
          cluster: wsConfig.cluster || 'mt1',
          wsHost: wsConfig.wsHost,
          wsPort: wsConfig.wsPort,
          wssPort: wsConfig.wsPort,
          forceTLS: wsConfig.forceTLS,
          enabledTransports: wsConfig.forceTLS ? ['wss'] : ['ws', 'wss'],
          disableStats: true,
          channelAuthorization: {
            endpoint: wsConfig.authEndpoint,
            transport: 'ajax',
          },
        })

        pusherInstance.connection?.bind?.(
          'state_change',
          (states: { current: string; previous: string }) => {
            if (cancelled) return
            if (states.current === 'connected') {
              setConnectionMode('live')
              if (wasDisconnected) {
                wasDisconnected = false
                void fetchSnapshot(lastServerTimeRef.current)
              }
            } else if (states.current === 'disconnected' || states.current === 'unavailable') {
              wasDisconnected = true
              setConnectionMode('polling')
            }
          },
        )

        const fleetChannel = pusherInstance.subscribe('private-admin-multisites')
        fleetChannel.bind('pusher:subscription_succeeded', () => {
          if (!cancelled) setConnectionMode('live')
        })
        fleetChannel.bind('pusher:subscription_error', () => {
          if (!cancelled) setConnectionMode('polling')
        })

        fleetChannel.bind('multisites.metrics.delta', (payloadData: any) => {
          const data = safeParsePayload(payloadData)
          if (!data?.siteId) return
          setSnapshot((prev) => {
            if (!prev) return prev
            const nextSites = prev.sites.map((s) =>
              s.siteId === data.siteId
                ? {
                    ...s,
                    lastSeenAt: data.updatedAt ?? s.lastSeenAt,
                    latestSummary: data.latestSummary ?? s.latestSummary,
                  }
                : s,
            )
            return {
              ...prev,
              fleetTotals: data.fleetTotals ?? prev.fleetTotals,
              sites: nextSites,
            }
          })
          markKeysChanged(['orders24h', 'revenue24h', 'activeVisitors', `site:${data.siteId}`])
        })

        fleetChannel.bind('multisites.site.status_changed', (payloadData: any) => {
          const data = safeParsePayload(payloadData)
          if (!data?.siteId) return
          setSnapshot((prev) => {
            if (!prev) return prev
            const nextSites = prev.sites.map((s) =>
              s.siteId === data.siteId
                ? {
                    ...s,
                    status: data.status ?? s.status,
                    lastLatencyMs: data.latencyMs ?? s.lastLatencyMs,
                    sslDaysRemaining: data.sslDaysRemaining ?? s.sslDaysRemaining,
                    lastSeenAt: data.checkedAt ?? s.lastSeenAt,
                  }
                : s,
            )
            const online = nextSites.filter((s) => s.status === 'online').length
            const degraded = nextSites.filter((s) => s.status === 'degraded').length
            const offline = nextSites.filter((s) => s.status === 'offline').length
            const maintenance = nextSites.filter((s) => s.status === 'maintenance').length
            const paused = nextSites.filter((s) => s.status === 'paused').length
            const pending = nextSites.filter((s) => s.status === 'pending').length
            return {
              ...prev,
              sites: nextSites,
              fleetTotals: {
                ...prev.fleetTotals,
                online,
                degraded,
                offline,
                maintenance,
                paused,
                pending,
              },
            }
          })
          markKeysChanged(['online', `site:${data.siteId}`])
        })

        fleetChannel.bind('multisites.summary.refreshed', (payloadData: any) => {
          const data = safeParsePayload(payloadData)
          if (!data?.siteId) return
          setSnapshot((prev) => {
            if (!prev) return prev
            return {
              ...prev,
              sites: prev.sites.map((s) =>
                s.siteId === data.siteId
                  ? {
                      ...s,
                      latestSummary: data.latestSummary ?? s.latestSummary,
                      installedVersions: data.installedVersions ?? s.installedVersions,
                      versionStatus: data.versionStatus ?? s.versionStatus,
                      securityScore: data.securityScore ?? s.securityScore,
                      lastSeenAt: data.checkedAt ?? s.lastSeenAt,
                    }
                  : s,
              ),
            }
          })
          markKeysChanged([`site:${data.siteId}`])
        })

        fleetChannel.bind('multisites.event.created', (payloadData: any) => {
          const data = safeParsePayload(payloadData)
          if (!data) return
          const normalized = {
            id: data.eventId ?? `live-${Date.now()}`,
            site: { siteId: data.siteId, name: data.siteName },
            ...data,
          }
          if (streamPausedRef.current) {
            setBufferedEvents((b) => [normalized, ...b].slice(0, 100))
          } else {
            setSnapshot((prev) =>
              prev
                ? {
                    ...prev,
                    recentEvents: [normalized, ...prev.recentEvents].slice(0, 100),
                  }
                : prev,
            )
          }
        })

        const handleIncidentEvent = (payloadData: any, resolved: boolean) => {
          const data = safeParsePayload(payloadData)
          if (!data) return
          setSnapshot((prev) => {
            if (!prev) return prev
            let nextIncidents = [...prev.openIncidents]
            if (resolved) {
              nextIncidents = nextIncidents.filter(
                (inc) => String(inc.id) !== String(data.incidentId),
              )
            } else {
              const idx = nextIncidents.findIndex(
                (inc) => String(inc.id) === String(data.incidentId),
              )
              const entry = {
                id: data.incidentId,
                site: { siteId: data.siteId, name: data.siteName },
                ...data,
              }
              if (idx >= 0) nextIncidents[idx] = { ...nextIncidents[idx], ...entry }
              else nextIncidents.unshift(entry)
            }
            const nextSites = prev.sites.map((s) =>
              s.siteId === data.siteId && typeof data.openIncidents === 'number'
                ? { ...s, openIncidents: data.openIncidents }
                : s,
            )
            return {
              ...prev,
              sites: nextSites,
              openIncidents: nextIncidents,
              fleetTotals: {
                ...prev.fleetTotals,
                openIncidents: nextIncidents.length,
              },
            }
          })
          markKeysChanged(['openIncidents'])
        }

        fleetChannel.bind('multisites.incident.opened', (d: any) => handleIncidentEvent(d, false))
        fleetChannel.bind('multisites.incident.escalated', (d: any) =>
          handleIncidentEvent(d, false),
        )
        fleetChannel.bind('multisites.incident.resolved', (d: any) => handleIncidentEvent(d, true))

        if (wsConfig.channels?.includes('presence-admin-multisites')) {
          const presenceChannel = pusherInstance.subscribe('presence-admin-multisites')
          const syncMembers = (membersObj: any) => {
            const list: LivePresenceMember[] = []
            membersObj?.each?.((m: any) => {
              list.push({ id: String(m.id), email: m.info?.email })
            })
            setPresenceMembers(list)
          }
          presenceChannel.bind('pusher:subscription_succeeded', (members: any) =>
            syncMembers(members),
          )
          presenceChannel.bind('pusher:member_added', (member: any) => {
            setPresenceMembers((prev) => {
              if (prev.some((m) => m.id === String(member.id))) return prev
              return [...prev, { id: String(member.id), email: member.info?.email }]
            })
          })
          presenceChannel.bind('pusher:member_removed', (member: any) => {
            setPresenceMembers((prev) => prev.filter((m) => m.id !== String(member.id)))
          })
        }
      } catch {
        if (!cancelled) setConnectionMode('polling')
      }
    }

    void connect()

    return () => {
      cancelled = true
      try {
        pusherInstance?.disconnect?.()
      } catch {
        // ignore disconnect error
      }
    }
  }, [
    snapshot?.realtimeCloudActive,
    snapshot?.wsConfig?.wsAppKey,
    snapshot?.wsConfig?.wsHost,
    fetchSnapshot,
    markKeysChanged,
  ])

  const refreshNow = useCallback(
    async (opts?: { poll?: boolean; siteId?: string | number }) => {
      const started = Date.now()
      setRefreshing(true)
      try {
        await fetchSnapshot(null, {
          poll: opts?.poll ?? true,
          siteId: opts?.siteId,
        })
        markKeysChanged([
          'online',
          'orders24h',
          'revenue24h',
          'activeVisitors',
          'openIncidents',
          ...(opts?.siteId ? [`site:${opts.siteId}`] : []),
        ])
      } finally {
        const elapsed = Date.now() - started
        if (elapsed < 350) {
          await new Promise((r) => setTimeout(r, 350 - elapsed))
        }
        setRefreshing(false)
      }
    },
    [fetchSnapshot, markKeysChanged],
  )

  return {
    snapshot,
    loading,
    refreshing,
    error,
    connectionMode,
    changedKeys,
    presenceMembers,
    streamPaused,
    bufferedEvents,
    flushBufferedEvents,
    toggleStreamPaused,
    refreshNow,
  }
}
