'use client'

import React, { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'

function getSessionId(): string {
  if (typeof window === 'undefined') return ''
  try {
    let sid = sessionStorage.getItem('as_live_session_id')
    if (!sid) {
      sid = 'lp_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
      sessionStorage.setItem('as_live_session_id', sid)
    }
    return sid
  } catch {
    return 'lp_' + Math.random().toString(36).slice(2, 10)
  }
}

function getDeviceType(): 'mobile' | 'tablet' | 'desktop' {
  if (typeof window === 'undefined') return 'desktop'
  const ua = navigator.userAgent.toLowerCase()
  if (/(tablet|ipad|playbook|silk)|(android(?!.*mobi))/i.test(ua)) {
    return 'tablet'
  }
  if (/Mobile|iP(hone|od)|Android|BlackBerry|IEMobile|Kindle|Silk-Accelerated|(hpw|web)OS|Opera M(obi|ini)/.test(ua)) {
    return 'mobile'
  }
  return 'desktop'
}

function getBrowserName(): string {
  if (typeof window === 'undefined') return ''
  const ua = navigator.userAgent
  if (ua.includes('Chrome') && !ua.includes('Edg') && !ua.includes('OPR')) return 'Chrome'
  if (ua.includes('Safari') && !ua.includes('Chrome')) return 'Safari'
  if (ua.includes('Firefox')) return 'Firefox'
  if (ua.includes('Edg')) return 'Edge'
  if (ua.includes('OPR') || ua.includes('Opera')) return 'Opera'
  return 'Browser'
}

export const LivePresenceTracker: React.FC<{ enabled?: boolean }> = ({ enabled = true }) => {
  const pathname = usePathname()
  const sessionIdRef = useRef<string>('')
  const deviceTypeRef = useRef<'mobile' | 'tablet' | 'desktop'>('desktop')
  const browserRef = useRef<string>('')

  useEffect(() => {
    if (!enabled) return

    sessionIdRef.current = getSessionId()
    deviceTypeRef.current = getDeviceType()
    browserRef.current = getBrowserName()

    const sendHeartbeat = async (pathOverride?: string) => {
      if (!sessionIdRef.current) return
      try {
        await fetch('/api/analytics/live-heartbeat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId: sessionIdRef.current,
            currentPath: pathOverride || window.location.pathname,
            deviceType: deviceTypeRef.current,
            browser: browserRef.current,
          }),
          keepalive: true,
        })
      } catch {
        // Silent catch for network hiccups
      }
    }

    // 1. Send initial heartbeat on mount
    sendHeartbeat(pathname)

    // 2. Setup periodic heartbeat (every 25 seconds)
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        sendHeartbeat(window.location.pathname)
      }
    }, 25000)

    // 3. Send heartbeat when tab becomes visible again
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        sendHeartbeat(window.location.pathname)
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)

    // 4. Send leave signal when page unloads / tab closes
    const handlePageHide = () => {
      if (!sessionIdRef.current) return
      try {
        const payload = JSON.stringify({ sessionId: sessionIdRef.current })
        if (navigator.sendBeacon) {
          navigator.sendBeacon('/api/analytics/live-leave', payload)
        } else {
          fetch('/api/analytics/live-leave', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: payload,
            keepalive: true,
          }).catch(() => {})
        }
      } catch {
        // ignore
      }
    }
    window.addEventListener('pagehide', handlePageHide)
    window.addEventListener('beforeunload', handlePageHide)

    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('pagehide', handlePageHide)
      window.removeEventListener('beforeunload', handlePageHide)
    }
  }, [pathname, enabled])

  return null
}
