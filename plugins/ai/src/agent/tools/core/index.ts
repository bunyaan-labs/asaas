import type { AIToolDefinition } from '../defineTool'
import { searchDocuments } from './searchDocuments'
import { getDocument } from './getDocument'
import { countDocuments } from './countDocuments'
import { describeCollection } from './describeCollection'
import { proposeUpdate } from './proposeUpdate'
import { proposeCreate } from './proposeCreate'
import { proposeDelete } from './proposeDelete'
import { proposePublish } from './proposePublish'
import { getProposalStatus } from './getProposalStatus'
import { cancelProposal } from './cancelProposal'
import { reviseProposal } from './reviseProposal'
import { searchKnowledge } from './searchKnowledge'
import { navigateTo } from './navigateTo'
import { listResources } from './listResources'
import { getGlobal } from './getGlobal'
import { getPageContext } from './getPageContext'
import { explainField } from './explainField'
import { highlightField } from './highlightField'
import { chartQuery } from './chartQuery'
import { renderChart } from './renderChart'
import { suggestActions } from './suggestActions'
import { getSuggestions } from './getSuggestions'

export const coreTools: AIToolDefinition[] = [
  // Discovery
  listResources,
  describeCollection,
  searchKnowledge,
  // Read
  searchDocuments,
  getDocument,
  countDocuments,
  getGlobal,
  // Page context
  getPageContext,
  explainField,
  // Navigate & UI
  navigateTo,
  highlightField,
  // Charts & insights
  chartQuery,
  renderChart,
  // Suggestions (Phase 4c)
  suggestActions,
  getSuggestions,
  // Propose (write)
  proposeUpdate,
  proposeCreate,
  proposeDelete,
  proposePublish,
  // Proposals management
  getProposalStatus,
  cancelProposal,
  reviseProposal,
]

// Re-export the SuggestedAction schema for UI use
export { SuggestedAction, type SuggestedActionType } from './suggestActions'
// Re-export executeGetSuggestions for runtime use
export { executeGetSuggestions } from './getSuggestions'
