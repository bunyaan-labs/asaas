'use client'

import Analytics from 'analytics'

type AnalyticsPlugin = {
  name: string
  config?: Record<string, unknown>
  initialize?: (...args: any[]) => any
  page?: (...args: any[]) => any
  track?: (...args: any[]) => any
  identify?: (...args: any[]) => any
  loaded?: () => boolean
}

const backendPlugin = ({
  endpoint = '/api/analytics/track',
}: { endpoint?: string } = {}): AnalyticsPlugin => {
  const send = async (payload: Record<string, unknown>) => {
    try {
      await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true,
      })
    } catch {
      // ignore
    }
  }

  return {
    name: 'internal-backend',
    loaded: () => true,
    page: ({ payload }: any) => {
      const url = payload?.properties?.url || payload?.properties?.href || payload?.properties?.path
      const path = payload?.properties?.path
      const sessionId = payload?.properties?.sessionId
      const deviceType = payload?.properties?.deviceType
      const browser = payload?.properties?.browser
      return send({ type: 'page', url, path, sessionId, deviceType, browser })
    },
    track: ({ payload }: any) => {
      const event = payload?.event
      const properties = payload?.properties
      const sessionId = payload?.properties?.sessionId
      const deviceType = payload?.properties?.deviceType
      const browser = payload?.properties?.browser
      return send({ type: 'track', event, properties, sessionId, deviceType, browser })
    },
    identify: ({ payload }: any) => {
      const userId = payload?.userId
      const traits = payload?.traits
      return send({ type: 'identify', userId, traits })
    },
  }
}

let _instance: any = null
function getAnalyticsInstance() {
  if (!_instance && typeof window !== 'undefined') {
    const AnalyticsFn = (Analytics as any)?.default || Analytics
    if (typeof AnalyticsFn === 'function') {
      _instance = AnalyticsFn({
        app: 'foundation-template',
        plugins: [backendPlugin()],
      })
    }
  }
  return _instance
}

export const analytics = new Proxy({} as any, {
  get(_, prop) {
    const inst = getAnalyticsInstance()
    if (inst && typeof inst[prop] === 'function') {
      return inst[prop].bind(inst)
    }
    if (inst) {
      return inst[prop]
    }
    return () => {}
  },
})
