import 'only-server'

// ---------------------------------------------------------------------------
// Trust Layer services
// ---------------------------------------------------------------------------
export { createProposal } from '../trust/createProposal.service'
export { approveProposal } from '../trust/approveProposal.service'
export { applyProposal } from '../trust/applyProposal.service'
export { revertProposal } from '../trust/revert.service'
export { undoProposalToPending, type UndoProposalResult } from '../trust/undo.service'
export {
  reviseProposalWithAI,
  type ReviseProposalArgs,
  type ReviseProposalResult,
} from '../trust/reviseProposal.service'
export { getProposalView } from '../trust/getProposalView.service'
export { listProposalsForReview } from '../trust/reviewQueue.service'

// ---------------------------------------------------------------------------
// Provider services
// ---------------------------------------------------------------------------
export {
  resolveModel,
  resolveEmbeddingModel,
  resolveTranscriptionModel,
  resolveSpeechModel,
} from '../providers/resolveModel.service'
export { getAISettingsDecrypted } from '../providers/secrets.service'

// ---------------------------------------------------------------------------
// Agent runtime
// ---------------------------------------------------------------------------
export { runAgent } from '../agent/runAgent.service'
export { createAgentContext } from '../agent/context'
export { buildSchemaSummary, buildSelect } from '../access/schemaSummary'
export { redactDocument, unsetByPath } from '../access/redact'

// ---------------------------------------------------------------------------
// Insights / Charts
// ---------------------------------------------------------------------------
export { aggregateDocuments } from '../insights/aggregateDocuments'
export type {
  AggregateInput,
  AggregateResult,
  AggregateContext,
} from '../insights/aggregateDocuments'
export { buildChartSpec, buildInlineChartSpec } from '../insights/buildChartSpec'
export type { BuildChartSpecOptions, InlineChartInput } from '../insights/buildChartSpec'

// ---------------------------------------------------------------------------
// Suggestions
// ---------------------------------------------------------------------------
export {
  defineAISignal,
  registerAISignals,
  getRegisteredSignals,
  computeSuggestions,
  invalidateSuggestionsCache,
  dismissSuggestion,
  snoozeSuggestion,
  computeFingerprint,
  coreSignals,
  proposalsAwaitingApproval,
  draftsNotReviewed,
  scheduledProposals,
} from '../suggestions'
export type {
  AISignalDefinition,
  Signal,
  SuggestionResult,
  ComputeSuggestionsInput,
} from '../suggestions'

// ---------------------------------------------------------------------------
// Scheduling
// ---------------------------------------------------------------------------
export { resolveSchedule } from '../scheduling/resolveSchedule'
export type { ResolveScheduleOptions, ResolvedSchedule } from '../scheduling/resolveSchedule'

export { cancelProposal } from '../scheduling/cancelProposal'
export type { CancelProposalArgs, CancelProposalResult } from '../scheduling/cancelProposal'

export { rescheduleProposal } from '../scheduling/rescheduleProposal'
export type {
  RescheduleProposalArgs,
  RescheduleProposalResult,
} from '../scheduling/rescheduleProposal'

export { notifyProposalEvent, getEventForState } from '../scheduling/notifyProposalEvent.service'
export type {
  ProposalEventType,
  ProposalEventExtra,
} from '../scheduling/notifyProposalEvent.service'
