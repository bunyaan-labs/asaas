export type BrowserType = 'chrome' | 'safari' | 'edge' | 'firefox' | 'opera' | 'other'

export type BrowserBreakdownItem = {
  browser: BrowserType
  label: string
  views: number
  percentage?: number
}

export type PeriodKey =
  | 'today'
  | 'yesterday'
  | 'last7Days'
  | 'last4Weeks'
  | 'last12Months'
  | 'last10Years'

export type HomePageViewsByBrowserResponse = {
  browsers: BrowserBreakdownItem[]
  period?: PeriodKey
  byPeriod?: Record<PeriodKey, BrowserBreakdownItem[]>
}
