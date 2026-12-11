/**
 * @bunyaan/asaas — Admin Slot Injection Registry
 *
 * Provides a registry system for injecting custom React components
 * into specific admin UI slots. Allows developers to extend the admin
 * panel with custom widgets, actions, and sidebar panels.
 *
 * @packageDocumentation
 */

import type { ComponentType } from 'react'

// ============================================================================
// Types
// ============================================================================

/**
 * Component that can be injected into an admin slot.
 * Receives standard props from the slot context.
 */
export type SlotComponent<P = Record<string, unknown>> = ComponentType<P>

/**
 * Dashboard widget component props.
 */
export interface DashboardWidgetProps {
  /** Current authenticated user */
  user?: { id: string; email?: string; role?: string }
  /** Locale for the admin panel */
  locale?: string
}

/**
 * Collection action component props.
 */
export interface CollectionActionProps {
  /** Collection slug */
  collectionSlug: string
  /** Selected document IDs (for bulk actions) */
  selectedIds?: string[]
  /** Current authenticated user */
  user?: { id: string; email?: string; role?: string }
}

/**
 * Document sidebar component props.
 */
export interface DocumentSidebarProps {
  /** Collection slug */
  collectionSlug: string
  /** Document ID */
  documentId?: string
  /** Document data */
  data?: Record<string, unknown>
  /** Current authenticated user */
  user?: { id: string; email?: string; role?: string }
}

/**
 * Global slot component props.
 */
export interface GlobalSlotProps {
  /** Global slug */
  globalSlug: string
  /** Global data */
  data?: Record<string, unknown>
  /** Current authenticated user */
  user?: { id: string; email?: string; role?: string }
}

/**
 * Navigation slot component props.
 */
export interface NavigationSlotProps {
  /** Current authenticated user */
  user?: { id: string; email?: string; role?: string }
  /** Current route path */
  currentPath?: string
}

/**
 * Registered slot item with metadata.
 */
export interface SlotItem<P = Record<string, unknown>> {
  /** Unique identifier for the slot item */
  id: string
  /** Component to render */
  component: SlotComponent<P>
  /** Sort order (lower = earlier) */
  order?: number
  /** Optional label for display */
  label?: string
  /** Condition to show/hide the component */
  condition?: (props: P) => boolean
}

/**
 * Admin slot injection configuration.
 *
 * Allows developers to inject custom components into specific admin UI slots.
 *
 * @example
 * ```ts
 * adminSlots: {
 *   // Add widgets to the dashboard
 *   dashboardWidgets: [
 *     { id: 'custom-stats', component: CustomStatsWidget, order: 10 },
 *   ],
 *
 *   // Add actions to specific collections
 *   collectionActions: {
 *     orders: [
 *       { id: 'export-csv', component: ExportOrdersButton, label: 'Export CSV' },
 *     ],
 *   },
 *
 *   // Add sidebar panels to documents
 *   documentSidebar: {
 *     products: [
 *       { id: 'inventory-panel', component: InventoryPanel },
 *     ],
 *   },
 *
 *   // Add content before/after globals
 *   globalSlots: {
 *     'payment-settings': {
 *       before: [{ id: 'payment-status', component: PaymentStatusBanner }],
 *       after: [{ id: 'payment-logs', component: PaymentLogsPanel }],
 *     },
 *   },
 *
 *   // Add navigation items
 *   navigationTop: [
 *     { id: 'quick-search', component: QuickSearchButton },
 *   ],
 *   navigationBottom: [
 *     { id: 'support-link', component: SupportLink },
 *   ],
 * }
 * ```
 */
export interface AdminSlotInjection {
  /**
   * Dashboard widget components.
   * Rendered in the admin dashboard main area.
   */
  dashboardWidgets?: SlotItem<DashboardWidgetProps>[]

  /**
   * Dashboard sidebar components.
   * Rendered in the dashboard sidebar area.
   */
  dashboardSidebar?: SlotItem<DashboardWidgetProps>[]

  /**
   * Collection list view toolbar actions.
   * Keyed by collection slug.
   */
  collectionActions?: Record<string, SlotItem<CollectionActionProps>[]>

  /**
   * Collection list view toolbar actions for all collections.
   * Applied to every collection.
   */
  collectionActionsGlobal?: SlotItem<CollectionActionProps>[]

  /**
   * Document edit view sidebar panels.
   * Keyed by collection slug.
   */
  documentSidebar?: Record<string, SlotItem<DocumentSidebarProps>[]>

  /**
   * Document edit view sidebar panels for all collections.
   * Applied to every collection.
   */
  documentSidebarGlobal?: SlotItem<DocumentSidebarProps>[]

  /**
   * Global edit view before/after content slots.
   * Keyed by global slug.
   */
  globalSlots?: Record<
    string,
    {
      before?: SlotItem<GlobalSlotProps>[]
      after?: SlotItem<GlobalSlotProps>[]
    }
  >

  /**
   * Navigation top area (above collections list).
   */
  navigationTop?: SlotItem<NavigationSlotProps>[]

  /**
   * Navigation bottom area (below collections list).
   */
  navigationBottom?: SlotItem<NavigationSlotProps>[]

  /**
   * Header area components (top bar).
   */
  header?: SlotItem<NavigationSlotProps>[]

  /**
   * Footer area components.
   */
  footer?: SlotItem<NavigationSlotProps>[]
}

// ============================================================================
// Global Registry
// ============================================================================

/**
 * Global admin slot registry.
 */
let globalRegistry: AdminSlotInjection = {}

/**
 * Configure the admin slot registry.
 *
 * @param config - Slot injection configuration
 */
export function configureAdminSlots(config: AdminSlotInjection): void {
  globalRegistry = mergeSlotConfigs(globalRegistry, config)
}

/**
 * Get the current admin slot registry.
 */
export function getAdminSlots(): AdminSlotInjection {
  return globalRegistry
}

/**
 * Clear the admin slot registry.
 */
export function clearAdminSlots(): void {
  globalRegistry = {}
}

/**
 * Register a single dashboard widget.
 */
export function registerDashboardWidget(item: SlotItem<DashboardWidgetProps>): void {
  if (!globalRegistry.dashboardWidgets) {
    globalRegistry.dashboardWidgets = []
  }
  globalRegistry.dashboardWidgets.push(item)
}

/**
 * Register a collection action for a specific collection.
 */
export function registerCollectionAction(
  collectionSlug: string,
  item: SlotItem<CollectionActionProps>,
): void {
  if (!globalRegistry.collectionActions) {
    globalRegistry.collectionActions = {}
  }
  if (!globalRegistry.collectionActions[collectionSlug]) {
    globalRegistry.collectionActions[collectionSlug] = []
  }
  globalRegistry.collectionActions[collectionSlug].push(item)
}

/**
 * Register a document sidebar panel for a specific collection.
 */
export function registerDocumentSidebar(
  collectionSlug: string,
  item: SlotItem<DocumentSidebarProps>,
): void {
  if (!globalRegistry.documentSidebar) {
    globalRegistry.documentSidebar = {}
  }
  if (!globalRegistry.documentSidebar[collectionSlug]) {
    globalRegistry.documentSidebar[collectionSlug] = []
  }
  globalRegistry.documentSidebar[collectionSlug].push(item)
}

/**
 * Register a global slot (before/after content).
 */
export function registerGlobalSlot(
  globalSlug: string,
  position: 'before' | 'after',
  item: SlotItem<GlobalSlotProps>,
): void {
  if (!globalRegistry.globalSlots) {
    globalRegistry.globalSlots = {}
  }
  if (!globalRegistry.globalSlots[globalSlug]) {
    globalRegistry.globalSlots[globalSlug] = {}
  }
  if (!globalRegistry.globalSlots[globalSlug][position]) {
    globalRegistry.globalSlots[globalSlug][position] = []
  }
  globalRegistry.globalSlots[globalSlug][position]!.push(item)
}

// ============================================================================
// Slot Retrieval Helpers
// ============================================================================

/**
 * Get dashboard widgets sorted by order.
 */
export function getDashboardWidgets(): SlotItem<DashboardWidgetProps>[] {
  return sortByOrder(globalRegistry.dashboardWidgets || [])
}

/**
 * Get dashboard sidebar items sorted by order.
 */
export function getDashboardSidebar(): SlotItem<DashboardWidgetProps>[] {
  return sortByOrder(globalRegistry.dashboardSidebar || [])
}

/**
 * Get collection actions for a specific collection.
 */
export function getCollectionActions(collectionSlug: string): SlotItem<CollectionActionProps>[] {
  const specific = globalRegistry.collectionActions?.[collectionSlug] || []
  const global = globalRegistry.collectionActionsGlobal || []
  return sortByOrder([...global, ...specific])
}

/**
 * Get document sidebar panels for a specific collection.
 */
export function getDocumentSidebar(collectionSlug: string): SlotItem<DocumentSidebarProps>[] {
  const specific = globalRegistry.documentSidebar?.[collectionSlug] || []
  const global = globalRegistry.documentSidebarGlobal || []
  return sortByOrder([...global, ...specific])
}

/**
 * Get global slot items for a specific global.
 */
export function getGlobalSlots(globalSlug: string): {
  before: SlotItem<GlobalSlotProps>[]
  after: SlotItem<GlobalSlotProps>[]
} {
  const slots = globalRegistry.globalSlots?.[globalSlug]
  return {
    before: sortByOrder(slots?.before || []),
    after: sortByOrder(slots?.after || []),
  }
}

/**
 * Get navigation top items.
 */
export function getNavigationTop(): SlotItem<NavigationSlotProps>[] {
  return sortByOrder(globalRegistry.navigationTop || [])
}

/**
 * Get navigation bottom items.
 */
export function getNavigationBottom(): SlotItem<NavigationSlotProps>[] {
  return sortByOrder(globalRegistry.navigationBottom || [])
}

/**
 * Get header items.
 */
export function getHeaderSlots(): SlotItem<NavigationSlotProps>[] {
  return sortByOrder(globalRegistry.header || [])
}

/**
 * Get footer items.
 */
export function getFooterSlots(): SlotItem<NavigationSlotProps>[] {
  return sortByOrder(globalRegistry.footer || [])
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Sort slot items by order (ascending).
 */
function sortByOrder<T extends { order?: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => (a.order ?? 100) - (b.order ?? 100))
}

/**
 * Merge two slot configurations.
 */
function mergeSlotConfigs(
  base: AdminSlotInjection,
  override: AdminSlotInjection,
): AdminSlotInjection {
  return {
    dashboardWidgets: mergeArrays(base.dashboardWidgets, override.dashboardWidgets),
    dashboardSidebar: mergeArrays(base.dashboardSidebar, override.dashboardSidebar),
    collectionActions: mergeRecordArrays(base.collectionActions, override.collectionActions),
    collectionActionsGlobal: mergeArrays(
      base.collectionActionsGlobal,
      override.collectionActionsGlobal,
    ),
    documentSidebar: mergeRecordArrays(base.documentSidebar, override.documentSidebar),
    documentSidebarGlobal: mergeArrays(base.documentSidebarGlobal, override.documentSidebarGlobal),
    globalSlots: mergeGlobalSlots(base.globalSlots, override.globalSlots),
    navigationTop: mergeArrays(base.navigationTop, override.navigationTop),
    navigationBottom: mergeArrays(base.navigationBottom, override.navigationBottom),
    header: mergeArrays(base.header, override.header),
    footer: mergeArrays(base.footer, override.footer),
  }
}

/**
 * Merge two arrays, deduplicating by ID.
 */
function mergeArrays<T extends { id: string }>(base?: T[], override?: T[]): T[] | undefined {
  if (!base && !override) return undefined
  if (!base) return override
  if (!override) return base

  const merged = [...base]
  for (const item of override) {
    const existingIndex = merged.findIndex((i) => i.id === item.id)
    if (existingIndex >= 0) {
      merged[existingIndex] = item // Override existing
    } else {
      merged.push(item)
    }
  }
  return merged
}

/**
 * Merge two record of arrays.
 */
function mergeRecordArrays<T extends { id: string }>(
  base?: Record<string, T[]>,
  override?: Record<string, T[]>,
): Record<string, T[]> | undefined {
  if (!base && !override) return undefined
  if (!base) return override
  if (!override) return base

  const merged: Record<string, T[]> = { ...base }
  for (const [key, items] of Object.entries(override)) {
    merged[key] = mergeArrays(merged[key], items) || []
  }
  return merged
}

/**
 * Merge global slots.
 */
function mergeGlobalSlots(
  base?: AdminSlotInjection['globalSlots'],
  override?: AdminSlotInjection['globalSlots'],
): AdminSlotInjection['globalSlots'] | undefined {
  if (!base && !override) return undefined
  if (!base) return override
  if (!override) return base

  const merged: AdminSlotInjection['globalSlots'] = { ...base }
  for (const [key, slots] of Object.entries(override)) {
    if (!merged[key]) {
      merged[key] = slots
    } else {
      merged[key] = {
        before: mergeArrays(merged[key].before, slots.before),
        after: mergeArrays(merged[key].after, slots.after),
      }
    }
  }
  return merged
}

// ============================================================================
// React Hook for Slot Rendering
// ============================================================================

/**
 * Filter slot items based on their condition.
 */
export function filterSlotItems<P>(items: SlotItem<P>[], props: P): SlotItem<P>[] {
  return items.filter((item) => {
    if (!item.condition) return true
    return item.condition(props)
  })
}

/**
 * Prepare slot items for rendering.
 * Returns filtered items with their components ready to be rendered.
 *
 * @example
 * ```tsx
 * import { createElement } from 'react'
 *
 * const items = prepareSlotItems(getDashboardWidgets(), { user })
 * return (
 *   <div>
 *     {items.map(({ id, component, props }) =>
 *       createElement(component, { key: id, ...props })
 *     )}
 *   </div>
 * )
 * ```
 */
export function prepareSlotItems<P extends Record<string, unknown>>(
  items: SlotItem<P>[],
  props: P,
): Array<{ id: string; component: SlotComponent<P>; props: P }> {
  const filtered = filterSlotItems(items, props)

  return filtered.map((item) => ({
    id: item.id,
    component: item.component,
    props,
  }))
}
