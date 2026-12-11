export type HomePageCountryViews = {
  country: string
  code?: string
  flag?: string
  views: number
}

export type CountryViews = HomePageCountryViews

export type PeriodKey =
  | 'today'
  | 'yesterday'
  | 'last7Days'
  | 'last4Weeks'
  | 'last12Months'
  | 'last10Years'

export type HomePageViewsByCountryResponse = {
  countries: HomePageCountryViews[]
  period?: PeriodKey
  byPeriod?: Record<PeriodKey, HomePageCountryViews[]>
}

