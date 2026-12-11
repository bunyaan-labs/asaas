/**
 * @bunyaan/asaas/ai
 *
 * Complete re-export of the @bunyaan/payload-ai plugin through the Asaas package.
 * Developers using @bunyaan/asaas do NOT need to install @bunyaan/payload-ai separately.
 *
 * Usage:
 *   import { aiPlugin, defineAITool } from '@bunyaan/asaas/ai'
 *   import type { AIPluginOptions, AIToolDefinition } from '@bunyaan/asaas/ai'
 *
 * For client components:
 *   import { CopilotPanel } from '@bunyaan/asaas/ai/client'
 *
 * For admin constants:
 *   import { COPILOT_LAUNCHER_PATH } from '@bunyaan/asaas/ai/admin'
 */

// ── Plugin entry & options ─────────────────────────────────────────────────
export { aiPlugin } from '@bunyaan/payload-ai'
export type {
  AIPluginOptions,
  ResolvedAIOptions,
  CollectionAccessPolicy,
  DataAccessLevel,
} from '@bunyaan/payload-ai'
export { getAIPluginOptions, DEFAULT_DENIED, DEFAULT_PII_EXCLUDES } from '@bunyaan/payload-ai'

// ── Tool system ────────────────────────────────────────────────────────────
export { defineAITool } from '@bunyaan/payload-ai'
export type { AIToolDefinition, AgentContext } from '@bunyaan/payload-ai'
export { registerAITools, getRegisteredTools, coreTools } from '@bunyaan/payload-ai'

// ── Agent context ──────────────────────────────────────────────────────────
export { createAgentContext } from '@bunyaan/payload-ai'
export type { AuthenticatedUser } from '@bunyaan/payload-ai'

// ── Knowledge system ───────────────────────────────────────────────────────
export {
  registerKnowledgeSource,
  getKnowledgeSources,
  searchKnowledge,
  ingestKnowledge,
} from '@bunyaan/payload-ai'
export type { KnowledgeSource, KnowledgeEntry } from '@bunyaan/payload-ai'

// ── Trust layer types ──────────────────────────────────────────────────────
export { PROPOSAL_STATES } from '@bunyaan/payload-ai'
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
} from '@bunyaan/payload-ai'

// ── Data access types ──────────────────────────────────────────────────────
export type { EffectivePolicy } from '@bunyaan/payload-ai'

// ── MCP integration ────────────────────────────────────────────────────────
export { buildMcpPluginOptions } from '@bunyaan/payload-ai'
export type { McpPluginOptions } from '@bunyaan/payload-ai'
