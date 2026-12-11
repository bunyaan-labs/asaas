import type { ActivityKey } from './activityKeys'
import type { AsaasRoleCheck } from './auth/roleChecks'

export interface BadgeMedia {
  id: string
  url?: string | null
  filename?: string | null
  mimeType?: string | null
  filesize?: number | null
  width?: number | null
  height?: number | null
  alt?: string | null
}

export interface BadgeRule {
  activity: ActivityKey | string
  threshold: number
  id?: string | null
}

export interface Badge {
  id: string
  name: string
  slug: string
  description?: string | null
  enabled?: boolean | null
  activity: ActivityKey | string
  actionType: 'count' | 'sum' | 'streak' | 'unique_count' | 'top_rank'
  operator:
    | 'greater_than'
    | 'greater_than_equal'
    | 'equal'
    | 'not_equal'
    | 'less_than'
    | 'less_than_or_equal'
  targetValue: number
  period: 'all_time' | 'monthly' | 'weekly' | 'daily'
  levelName?: string | null
  color?: string | null
  sortOrder?: number | null
  targetItem?:
    | {
        relationTo: string
        value: string | { id: string; [key: string]: any }
      }
    | string
    | null
  targetId?: string | null
  iconType?: 'none' | 'upload' | 'iconClass' | null
  uploadedIcon?: string | BadgeMedia | null
  iconClass?: string | null
  createdAt?: string
  updatedAt?: string
}

export interface UserActivityLog {
  id: string
  user: string | { id: string; [key: string]: any }
  activityKey: ActivityKey | string
  activityId?: string | null
  value?: number | null
  metadata?: Record<string, any> | null
  createdAt?: string
  updatedAt?: string
}

export interface UserBadgeProgress {
  id: string
  user: string | { id: string; [key: string]: any }
  badge: string | Badge
  activityKey?: string | null
  currentValue: number
  targetValue: number
  progressPercentage: number
  achieved: boolean
  achievedAt?: string | null
  createdAt?: string
  updatedAt?: string
}

export interface GamificationPluginOptions {
  disabled?: boolean
  licenseKey?: string
  /**
   * Slug of the shares collection used to verify share activity in shareContent.action.
   * Defaults to 'social-shares'.
   */
  sharesCollectionSlug?: string
  /**
   * Slug of the collection that holds user documents. Both `user-activity-logs`
   * and `user-badge-progress` will create a `relationship` field pointing to
   * this collection. Defaults to `'users'`.
   */
  usersCollection?: string
  /**
   * Optional collection slugs (e.g. `['products', 'services']`) that Badges can
   * target via a polymorphic `targetItem` relationship field for entity-specific
   * rules such as "buy a specific product" or "book a specific service".
   */
  targetCollections?: string[]
  /**
   * Returns true when the request user holds admin privileges.
   *
   * Used by every gamification-provided collection, endpoint and admin UI gate
   * instead of the built-in role check. Omit to keep the default
   * single-`role` / `roles`-array check against the `admin` role.
   */
  isAdmin?: AsaasRoleCheck
  /**
   * Returns true when the request user holds editor privileges.
   *
   * Used by gamification-provided content/collection gates that allow editors.
   * Omit to keep the default single-`role` / `roles`-array check against the
   * `editor` role.
   */
  isEditor?: AsaasRoleCheck
  collections?: {
    badges?: boolean
    badgeMedia?: boolean
    userActivityLogs?: boolean
    userBadgeProgress?: boolean
  }
  endpoints?: {
    register?: boolean
    user?: boolean
  }
}
