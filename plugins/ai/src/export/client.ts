// Client barrel for @bunyaan/payload-ai/client
// Each component file carries its own 'use client' directive.
// Do NOT add 'use client' here — this is a re-export barrel, not a component.

export { CopilotProvider } from '../admin/components/CopilotProvider'
export { CopilotLauncher } from '../admin/components/CopilotLauncher'
export { CopilotPanel } from '../admin/components/CopilotPanel'
export { NavigationCard } from '../admin/components/NavigationCard'

// Page context components
export { PageContextCollector } from '../admin/components/page/PageContextCollector'
export type { PageContextCollectorProps } from '../admin/components/page/PageContextCollector'

export { ExplainModeOverlay, useExplainMode } from '../admin/components/page/ExplainModeOverlay'
export type { ExplainModeOverlayProps } from '../admin/components/page/ExplainModeOverlay'

export {
  FieldHighlighter,
  useFieldHighlight,
  highlightFieldImmediate,
} from '../admin/components/page/FieldHighlighter'
export type {
  FieldHighlighterProps,
  FieldHighlightRequest,
} from '../admin/components/page/FieldHighlighter'

export { PageContextChip, PageContextChipMini } from '../admin/components/page/PageContextChip'
export type { PageContextChipProps } from '../admin/components/page/PageContextChip'

// Insights / Chart components
export { ChartCard, ChartDataTable, ChartModal } from '../admin/components/insights'
export type {
  ChartCardProps,
  ChartDataTableProps,
  ChartModalProps,
} from '../admin/components/insights'

// Suggestion components
export {
  SuggestionChips,
  SuggestedForYou,
  AISuggestedActionsWidget,
} from '../admin/components/suggestions'
export type {
  SuggestionChipsProps,
  SuggestedAction,
  SuggestedForYouProps,
  AISuggestedActionsWidgetProps,
} from '../admin/components/suggestions'

// Page context hook for custom views
export {
  useCopilotPageContext,
  usePageContextExtensions,
  getPageContextExtensions,
  clearPageContextExtensions,
} from '../admin/hooks/useCopilotPageContext'

// ---------------------------------------------------------------------------
// Server actions — re-exported from the client barrel so that client
// components can import them from '@bunyaan/payload-ai/client'.
// The 'use server' directive in each action file is what registers them as
// server actions; this re-export just makes them importable from client code.
// ---------------------------------------------------------------------------
export * from '../actions/proposals.action'
export * from '../actions/settings.action'
export {
  getConversationHistoryAction,
  clearConversationAction,
} from '../actions/conversation.action'
export { refreshChartAction } from '../insights/refreshChartAction'

// Suggestion actions
export {
  getSuggestionsAction,
  dismissSuggestionAction,
  snoozeSuggestionAction,
} from '../actions/suggestions.action'
export type { GetSuggestionsInput, GetSuggestionsResult } from '../actions/suggestions.action'
