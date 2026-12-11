import type { Payload } from 'payload'

export interface QuickActionItem {
  /** Optional unique identifier */
  id?: string
  /** Display label (string or multilingual dictionary { en: '...', ar: '...' }) */
  label: string | Record<string, string>
  /** Admin URL or target href (e.g. '/admin/collections/doctors/create') */
  href: string
  /** Display icon or emoji (e.g. '＋', '⚙️', '🩺', '📊') */
  icon?: string
  /** Ordering weight (lower numbers appear first) */
  order?: number
  /** Optional predicate to check if the current user has permission to see this action */
  permission?: (user: any) => boolean
  /** Target window */
  target?: '_blank' | '_self'
}

export interface QuickStatDetail {
  /** Display label for detail metric */
  label: string | Record<string, string>
  /** Optional where condition to count docs in collection */
  where?: Record<string, any>
  /** Precomputed static value */
  value?: number | string
  /** Dynamic custom count resolver */
  count?: (payload: Payload) => Promise<number | string> | number | string
}

export interface QuickStatItem {
  id?: string
  /** Display label for the card */
  label: string | Record<string, string>
  /** Collection slug to automatically query total documents via payload.count({ collection }) */
  collection?: string
  /** Where query condition when counting documents in the collection */
  where?: Record<string, any>
  /** Static value or dynamic function to compute metric value */
  value?: number | string | ((payload: Payload) => Promise<number | string> | number | string)
  /** Display emoji or icon */
  icon?: string
  /** Link target (defaults to `/admin/collections/${collection}`) */
  href?: string
  /** Visual badge color */
  color?:
    | 'indigo'
    | 'blue'
    | 'purple'
    | 'rose'
    | 'green'
    | 'amber'
    | 'emerald'
    | 'cyan'
    | 'orange'
    | string
  /** Ordering weight */
  order?: number
  /** Optional permission check */
  permission?: (user: any) => boolean
  /** Sub-metrics / breakdown details */
  details?: QuickStatDetail[]
}

export interface DashboardWidgetCustomizations {
  quickActions?: QuickActionItem[]
  filterQuickActions?: (action: QuickActionItem) => boolean
  quickStats?: QuickStatItem[]
  quickSummary?: QuickStatItem[]
  filterQuickStats?: (stat: QuickStatItem) => boolean
  filterQuickSummary?: (stat: QuickStatItem) => boolean
}

/**
 * Resolves a multilingual or plain string label into the appropriate locale string.
 */
export function resolveLocalizedLabel(
  label: string | Record<string, string> | undefined | null,
  locale = 'en',
): string {
  if (!label) return ''
  if (typeof label === 'string') return label
  if (typeof label === 'object') {
    return label[locale] || label.en || label[Object.keys(label)[0]] || ''
  }
  return String(label)
}

const registeredQuickActions: QuickActionItem[] = []
const registeredQuickStats: QuickStatItem[] = []

/**
 * Register a single custom action tile in the QuickActions dashboard widget.
 */
export function registerQuickAction(action: QuickActionItem): void {
  if (action && action.href) {
    registeredQuickActions.push(action)
  }
}

/**
 * Register multiple custom action tiles in the QuickActions dashboard widget.
 */
export function registerQuickActions(actions: QuickActionItem[]): void {
  for (const a of actions) {
    registerQuickAction(a)
  }
}

/**
 * Retrieve all registered quick action tiles.
 */
export function getRegisteredQuickActions(): QuickActionItem[] {
  return [...registeredQuickActions]
}

/**
 * Reset registered quick action tiles back to default.
 */
export function resetQuickActions(): void {
  registeredQuickActions.length = 0
}

/**
 * Register a single custom stat card in the QuickStats / QuickSummary dashboard widget.
 */
export function registerQuickStat(stat: QuickStatItem): void {
  if (stat) {
    registeredQuickStats.push(stat)
  }
}

/**
 * Register multiple custom stat cards in the QuickStats / QuickSummary dashboard widget.
 */
export function registerQuickStats(stats: QuickStatItem[]): void {
  for (const s of stats) {
    registerQuickStat(s)
  }
}

/**
 * Retrieve all registered quick summary stat cards.
 */
export function getRegisteredQuickStats(): QuickStatItem[] {
  return [...registeredQuickStats]
}

/**
 * Reset registered quick summary stat cards back to default.
 */
export function resetQuickStats(): void {
  registeredQuickStats.length = 0
}
