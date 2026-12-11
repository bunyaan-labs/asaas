export type DeviceType = 'desktop' | 'mobile' | 'tablet' | 'other'

export type DeviceBreakdownItem = {
  device: DeviceType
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

export type HomePageViewsByDeviceResponse = {
  devices: DeviceBreakdownItem[]
  period?: PeriodKey
  byPeriod?: Record<PeriodKey, DeviceBreakdownItem[]>
}
