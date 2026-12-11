export interface BadgeProgressInfo {
  id: string
  badgeId: string
  currentValue: number
  targetValue: number
  progressPercentage: number
  achieved: boolean
}

export interface NewlyAchievedBadgeInfo {
  id: string
  name: string
  levelName?: string
}

/** Raw registration result returned by server actions. */
export interface RegisterActivityResult {
  success: boolean
  error?: string
  rulesEvaluated?: number
  newlyAchievedBadges?: NewlyAchievedBadgeInfo[]
  badgeProgress?: BadgeProgressInfo[]
}
