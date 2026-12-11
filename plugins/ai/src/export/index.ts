// Main public barrel for @bunyaan/payload-ai
// Server-safe — no 'use client' directive.

export { aiPlugin } from '../plugin/aiPlugin'
export type {
  AIPluginOptions,
  AIDateDisplayOptions,
  ResolvedAIOptions,
  CollectionAccessPolicy,
  DataAccessLevel,
} from '../plugin/options'
export { getAIPluginOptions, DEFAULT_DENIED, DEFAULT_PII_EXCLUDES } from '../plugin/options'

export { buildMcpPluginOptions } from '../plugin/mcp'
export type { McpPluginOptions } from '../plugin/mcp'

export { defineAITool } from '../agent/tools/defineTool'
export type { AIToolDefinition } from '../agent/tools/defineTool'

export { registerAITools, getRegisteredTools } from '../agent/tools/registry'

export { createAgentContext } from '../agent/context'

export { coreTools } from '../agent/tools/core'

// ---------------------------------------------------------------------------
// Trust Layer — type-only re-exports
// Server-only exports (services) are available via the '@bunyaan/payload-ai/server' subpath.
// Do not import them here.
// ---------------------------------------------------------------------------
export type {
  ProposalRecord,
  ProposalItem,
  FieldChange,
  ExecutionMode,
  ProposalState,
  ProposalOperation,
  RiskLevel,
  RiskAssessment,
  ProposalView,
  ProposalRow,
  ApplyResult,
  ApproveResult,
  StalenessResult,
  Conflict,
  ItemResult,
} from '../trust/types'

// PROPOSAL_STATES value export (needed by AIChangeProposals.ts)
export { PROPOSAL_STATES } from '../trust/types'

// ---------------------------------------------------------------------------
// Data Access — type-only
// ---------------------------------------------------------------------------
export type { EffectivePolicy } from '../access/dataAccess'

// ---------------------------------------------------------------------------
// Agent Layer — type-only
// ---------------------------------------------------------------------------
export type { AgentContext } from '../agent/context'
export type { AuthenticatedUser } from '../agent/types'

// ---------------------------------------------------------------------------
// Knowledge System
// ---------------------------------------------------------------------------
export { registerKnowledgeSource, getKnowledgeSources } from '../knowledge/sources'
export type { KnowledgeSource, KnowledgeEntry } from '../knowledge/sources'
export { searchKnowledge } from '../knowledge/retrieve.service'
export { ingestKnowledge } from '../knowledge/ingest.service'

// ---------------------------------------------------------------------------
// Insights / Charts
// ---------------------------------------------------------------------------
export {
  ChartSpec,
  ChartSeries,
  ChartXAxis,
  ChartMeta,
  ChartRow,
  ChartType,
  ChartQuery,
  BucketType,
  MetricOp,
} from '../insights/chartSpec'
export type {
  ChartSpec as ChartSpecType,
  ChartSeries as ChartSeriesType,
  ChartXAxis as ChartXAxisType,
  ChartMeta as ChartMetaType,
  ChartRow as ChartRowType,
  ChartType as ChartTypeValue,
  ChartQuery as ChartQueryType,
  BucketType as BucketTypeValue,
  MetricOp as MetricOpValue,
} from '../insights/chartSpec'
