export type LiveSession = {
  sessionId: string
  countryCode: string
  countryName: string
  city?: string
  region?: string
  currentPath: string
  lastSeenAt: string
  deviceType?: 'desktop' | 'mobile' | 'tablet' | 'other'
  browser?: string
}

export type CountryLiveStats = {
  code: string
  country: string
  flag?: string
  active: number
  percentage: number
}

export type PageLiveStats = {
  path: string
  active: number
}

export type LiveVisitorsStats = {
  enabled?: boolean
  totalActive: number
  driver: 'database' | 'redis'
  byCountry: Record<string, number>
  topCountries: CountryLiveStats[]
  topPages: PageLiveStats[]
  recentVisitors: LiveSession[]
  timestamp: string
}

export interface LivePresenceDriver {
  name: 'database' | 'redis'
  recordHeartbeat(session: LiveSession): Promise<void>
  removeSession(sessionId: string): Promise<void>
  getLiveStats(windowSeconds?: number): Promise<LiveVisitorsStats>
  ping(): Promise<boolean>
}
