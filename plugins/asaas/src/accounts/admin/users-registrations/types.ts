export type RegistrationsResponse = {
  today: number
  last24Hours: number
  prev24Hours: number
  lastWeek: number
  prevWeek: number
  lastMonth: number
  prevMonth: number
  sparkTodayHourly: number[]
  sparkLast24Hourly: number[]
  chartData: { date: string; dateStr: string; users: number }[]
}
