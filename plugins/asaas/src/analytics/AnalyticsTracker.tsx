'use client'

import React, { useEffect, useRef } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'

import { analytics } from './client'
import { detectDeviceTypeFromUserAgent } from './deviceDetection'

function getDeviceType(): 'mobile' | 'tablet' | 'desktop' {
  if (typeof window === 'undefined') return 'desktop'
  return detectDeviceTypeFromUserAgent(navigator.userAgent, navigator.maxTouchPoints || 0)
}

function getBrowserName(): string {
  if (typeof window === 'undefined') return 'Other'
  const ua = navigator.userAgent
  if (ua.includes('Chrome') && !ua.includes('Edg') && !ua.includes('OPR')) return 'Chrome'
  if (ua.includes('Safari') && !ua.includes('Chrome')) return 'Safari'
  if (ua.includes('Firefox')) return 'Firefox'
  if (ua.includes('Edg')) return 'Edge'
  if (ua.includes('OPR') || ua.includes('Opera')) return 'Opera'
  return 'Other'
}

export const AnalyticsTracker: React.FC = () => {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const lastTrackedKeyRef = useRef<string>('')

  useEffect(() => {
    const qs = searchParams?.toString()
    const url =
      typeof window !== 'undefined'
        ? `${window.location.origin}${pathname}${qs ? `?${qs}` : ''}`
        : undefined

    const trackKey = `${pathname}?${qs || ''}`
    if (lastTrackedKeyRef.current === trackKey) return
    lastTrackedKeyRef.current = trackKey

    let sessionId: string | undefined = undefined
    if (typeof window !== 'undefined') {
      try {
        sessionId = sessionStorage.getItem('as_live_session_id') || undefined
      } catch {
        // ignore
      }
    }

    const deviceType = getDeviceType()
    const browser = getBrowserName()

    analytics.page({
      url,
      path: pathname,
      sessionId,
      deviceType,
      browser,
    })
  }, [pathname, searchParams])

  return null
}
