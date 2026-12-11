// Suggestions barrel export for @bunyaan/payload-ai

// Signal definition and types
export { defineAISignal } from './defineSignal'
export type { AISignalDefinition, Signal, AgentContext } from './defineSignal'

// Signal registration
export { registerAISignals, getRegisteredSignals } from './registerAISignals'

// Suggestion computation
export {
  computeSuggestions,
  invalidateCache as invalidateSuggestionsCache,
  dismissSuggestion,
  snoozeSuggestion,
  computeFingerprint,
} from './computeSuggestions'
export type { SuggestionResult, ComputeSuggestionsInput } from './computeSuggestions'

// Core signals
export {
  coreSignals,
  proposalsAwaitingApproval,
  draftsNotReviewed,
  scheduledProposals,
} from './signals'
