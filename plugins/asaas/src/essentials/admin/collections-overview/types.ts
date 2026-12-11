export type TimeRange = '24h' | '7d' | '30d'

export type ActivityCounts = {
  added: number
  updated: number
  deleted: number
}

export type CollectionStats = {
  total: number
  last24Hours: ActivityCounts
  lastWeek: ActivityCounts
  lastMonth: ActivityCounts
  lastActivityAt?: string | null
}

export type CollectionsStatsResponse = {
  stats: Record<string, CollectionStats>
  timestamp: string
}

export type SerializedEntity = {
  slug: string
  type: 'collections' | 'globals'
  label: string
  href: string
  createHREF?: string
  hasCreatePermission?: boolean
  isLocked?: boolean
  userEditing?: string | null
  lastEditedAt?: string | null
}

export type SerializedNavGroup = {
  label: string
  entities: SerializedEntity[]
}
