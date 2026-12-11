export type HomePageViewsChartPoint = {
  label: string
  views: number
}

export type Point = HomePageViewsChartPoint

export type HomePageViewsPeriodPoint = {
  key: string
  views: number
}

export type HomePageViewsResponse = {
  today: HomePageViewsPeriodPoint
  yesterday: HomePageViewsPeriodPoint
  last7Days: HomePageViewsPeriodPoint[]
  last4Weeks: HomePageViewsPeriodPoint[]
  last12Months: HomePageViewsPeriodPoint[]
  last10Years: HomePageViewsPeriodPoint[]
  chartData: HomePageViewsChartPoint[]
}
