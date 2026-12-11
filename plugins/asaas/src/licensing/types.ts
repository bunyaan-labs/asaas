export type LicenseTier = 'free' | 'pro' | 'enterprise'

export interface LicenseFeatures {
  ecommercePro?: boolean
  reservePro?: boolean
  gamificationPro?: boolean
  marketingPro?: boolean
  realtimePro?: boolean
  socialPro?: boolean
  analyticsPro?: boolean
  customBranding?: boolean
  [featureName: string]: boolean | undefined
}

export interface LicenseLimits {
  monthlyOrders?: number
  monthlyBookings?: number
  monthlyEmails?: number
  monthlySms?: number
  [quotaName: string]: number | undefined
}

export interface LicenseEntitlement {
  key: string
  tier: LicenseTier
  organizationId?: string
  organizationName?: string
  domain?: string
  issuedAt: number
  expiresAt: number // 0 for lifetime
  features: LicenseFeatures
  limits: LicenseLimits
  signature?: string
}

export interface LicenseValidationResult {
  valid: boolean
  tier: LicenseTier
  entitlement?: LicenseEntitlement
  reason?: string
  daysRemaining?: number
  isExpired?: boolean
}

export interface PortalUsageRecord {
  metric: string
  delta: number
  timestamp?: number
}
