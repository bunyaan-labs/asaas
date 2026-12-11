import type { ChartSpec } from '../../insights/chartSpec'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface NormalizedToolPart {
  toolName: string
  toolCallId?: string
  state?: string
  input?: Record<string, unknown>
  output?: Record<string, unknown>
}

export interface NavCardItem {
  href: string
  description: string
}

export type ProgressStep =
  | { kind: 'text'; text: string }
  | { kind: 'tool'; toolName: string; label: string; state?: string }

export interface PartitionedAssistantParts {
  /** Intermediate narration & tool calls that preceded the final answer */
  progressSteps: ProgressStep[]
  /** Main answer text blocks (each rendered as a distinct Markdown block) */
  answerTexts: string[]
  /** Tool badges to show live when no final post-tool answer exists yet */
  inlineTools: Array<{ toolName: string; label: string; state?: string }>
  /** Nav confirmation cards extracted from any step */
  navCards: NavCardItem[]
  /** Chart specs extracted from any step */
  chartSpecs: ChartSpec[]
  /** Proposal IDs returned by propose_* tool calls */
  proposalIds: string[]
  /** Proposal IDs mutated in-place (revised/cancelled) by tool calls */
  revisedProposalIds: string[]
  /** Plain text for clipboard copy (prefers final answer; falls back to all text) */
  copyableText: string
  /** All text concatenated for proposal ID scanning */
  allText: string
}

// ---------------------------------------------------------------------------
// Tool detection & formatting helpers (supports AI SDK v5 + legacy v4 parts)
// ---------------------------------------------------------------------------

const TOOL_LABELS: Record<string, string> = {
  core_describeCollection: 'Inspected schema',
  core_listResources: 'Listed collections & globals',
  core_countDocuments: 'Counted records',
  core_searchDocuments: 'Searched records',
  core_getDocument: 'Loaded document',
  core_getGlobal: 'Loaded global settings',
  core_searchKnowledge: 'Searched documentation',
  core_navigateTo: 'Prepared navigation',
  core_explainField: 'Explained field',
  core_highlightField: 'Highlighted field',
  core_getPageContext: 'Checked page context',
  core_chartQuery: 'Generated chart',
  core_renderChart: 'Rendered chart',
  core_suggestActions: 'Prepared suggested actions',
  core_getSuggestions: 'Loaded suggestions',
  core_proposeCreate: 'Drafted create proposal',
  core_proposeUpdate: 'Drafted update proposal',
  core_proposeDelete: 'Drafted delete proposal',
  core_proposePublish: 'Drafted publish proposal',
  core_reviseProposal: 'Updated proposal',
  core_getProposalStatus: 'Checked proposal status',
  core_cancelProposal: 'Cancelled proposal',
  analytics_salesSummary: 'Checked sales summary',
  analytics_topProducts: 'Checked top products',
  ecommerce_lowStockReport: 'Checked low-stock report',
}

export function formatToolLabel(toolName: string): string {
  if (TOOL_LABELS[toolName]) return TOOL_LABELS[toolName]
  // Strip namespace prefix like "core_", "ecommerce_", "analytics_" and humanize camelCase
  const withoutPrefix = toolName.replace(/^[a-z]+_/, '')
  const spaced = withoutPrefix
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim()
  if (!spaced) return toolName
  return spaced.charAt(0).toUpperCase() + spaced.slice(1).toLowerCase()
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function extractToolPart(part: any): NormalizedToolPart | null {
  if (!part || typeof part !== 'object' || typeof part.type !== 'string') return null

  // Legacy AI SDK v4 shape
  if (part.type === 'tool-invocation') {
    const toolName = String(part.toolName ?? part.toolInvocationId ?? 'tool')
    return {
      toolName,
      toolCallId: typeof part.toolInvocationId === 'string' ? part.toolInvocationId : undefined,
      state: typeof part.state === 'string' ? part.state : undefined,
      input: isPlainObject(part.args) ? part.args : undefined,
      output: isPlainObject(part.result) ? part.result : undefined,
    }
  }

  // AI SDK v5 dynamic tool part
  if (part.type === 'dynamic-tool') {
    const toolName = String(part.toolName ?? part.toolCallId ?? 'tool')
    return {
      toolName,
      toolCallId: typeof part.toolCallId === 'string' ? part.toolCallId : undefined,
      state: typeof part.state === 'string' ? part.state : undefined,
      input: isPlainObject(part.input) ? part.input : undefined,
      output: isPlainObject(part.output) ? part.output : undefined,
    }
  }

  // AI SDK v5 static typed tool part (`tool-<toolName>`)
  if (part.type.startsWith('tool-') && part.type.length > 5) {
    const toolName = part.type.slice(5)
    return {
      toolName,
      toolCallId: typeof part.toolCallId === 'string' ? part.toolCallId : undefined,
      state: typeof part.state === 'string' ? part.state : undefined,
      input: isPlainObject(part.input) ? part.input : undefined,
      output: isPlainObject(part.output) ? part.output : undefined,
    }
  }

  return null
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val)
}

function isChartSpec(val: unknown): val is ChartSpec {
  if (!isPlainObject(val)) return false
  return (
    typeof val.type === 'string' &&
    typeof val.title === 'string' &&
    isPlainObject(val.x) &&
    Array.isArray(val.series) &&
    Array.isArray(val.rows) &&
    isPlainObject(val.meta)
  )
}

// ---------------------------------------------------------------------------
// Main partitioner
// ---------------------------------------------------------------------------

/**
 * Partitions an assistant message's `parts` array so that:
 * 1. Multi-step text parts are NEVER smashed together on a single line.
 * 2. Intermediate "Let me check..." narration & tool calls before a final answer
 *    are grouped into `progressSteps` (collapsible in the UI).
 * 3. Interactive cards (`NavigationCard`, `ChartCard`) are always extracted and
 *    rendered visibly outside collapsed steps.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function partitionAssistantParts(parts: any[]): PartitionedAssistantParts {
  const navCards: NavCardItem[] = []
  const chartSpecs: ChartSpec[] = []
  const proposalIdSet = new Set<string>()
  const revisedProposalIdSet = new Set<string>()
  const allTexts: string[] = []

  // First pass: identify tool indices & extract interactive cards from every step
  let lastToolIndex = -1
  const extractedTools = new Map<number, NormalizedToolPart>()

  parts.forEach((part, idx) => {
    if (part?.type === 'text' && typeof part.text === 'string' && part.text.trim()) {
      allTexts.push(part.text.trim())
      return
    }

    const tool = extractToolPart(part)
    if (!tool) return

    extractedTools.set(idx, tool)
    lastToolIndex = idx

    // Extract NavigationCard if applicable
    if (tool.toolName === 'core_navigateTo' || tool.output?.action === 'navigate') {
      const src = tool.output ?? tool.input ?? {}
      if (typeof src.href === 'string') {
        navCards.push({
          href: src.href,
          description: typeof src.description === 'string' ? src.description : src.href,
        })
      }
    }

    // Extract ChartCard if tool returned a valid ChartSpec
    if (tool.output && isChartSpec(tool.output.chart)) {
      chartSpecs.push(tool.output.chart)
    } else if (isChartSpec(tool.output)) {
      chartSpecs.push(tool.output)
    }

    // Extract Proposal IDs returned by propose_* or reviseProposal tools
    if (
      tool.output &&
      typeof tool.output.id === 'string' &&
      (tool.toolName.includes('propose') ||
        tool.toolName.includes('reviseProposal') ||
        (typeof tool.output.shortId === 'string' && Array.isArray(tool.output.allowedModes)))
    ) {
      proposalIdSet.add(tool.output.id)
      if (tool.toolName.includes('reviseProposal') && tool.output.ok === true) {
        revisedProposalIdSet.add(tool.output.id)
      }
    }
  })

  // Check whether there is non-empty text AFTER the last tool call (i.e. a final answer)
  const finalTextsAfterLastTool: string[] = []
  if (lastToolIndex !== -1) {
    for (let i = lastToolIndex + 1; i < parts.length; i++) {
      const part = parts[i]
      if (part?.type === 'text' && typeof part.text === 'string' && part.text.trim()) {
        finalTextsAfterLastTool.push(part.text.trim())
      }
    }
  }

  const hasFinalAnswerAfterTools = lastToolIndex !== -1 && finalTextsAfterLastTool.length > 0

  const progressSteps: ProgressStep[] = []
  const answerTexts: string[] = []
  const inlineTools: Array<{ toolName: string; label: string; state?: string }> = []

  if (hasFinalAnswerAfterTools) {
    // Everything up through lastToolIndex goes into collapsible progressSteps
    for (let i = 0; i <= lastToolIndex; i++) {
      const part = parts[i]
      if (part?.type === 'text' && typeof part.text === 'string' && part.text.trim()) {
        progressSteps.push({ kind: 'text', text: part.text.trim() })
        continue
      }
      const tool = extractedTools.get(i)
      if (tool) {
        progressSteps.push({
          kind: 'tool',
          toolName: tool.toolName,
          label: formatToolLabel(tool.toolName),
          state: tool.state,
        })
      }
    }
    answerTexts.push(...finalTextsAfterLastTool)
  } else {
    // No final post-tool answer yet (streaming in progress, or DB-loaded message with no tool parts)
    parts.forEach((part, idx) => {
      if (part?.type === 'text' && typeof part.text === 'string' && part.text.trim()) {
        answerTexts.push(part.text.trim())
        return
      }
      const tool = extractedTools.get(idx)
      if (
        tool &&
        tool.toolName !== 'core_navigateTo' &&
        tool.output?.action !== 'navigate' &&
        !(tool.output && isChartSpec(tool.output.chart))
      ) {
        inlineTools.push({
          toolName: tool.toolName,
          label: formatToolLabel(tool.toolName),
          state: tool.state,
        })
      }
    })
  }

  const copyableText = (answerTexts.length > 0 ? answerTexts : allTexts).join('\n\n')
  const allText = allTexts.join('\n\n')

  return {
    progressSteps,
    answerTexts,
    inlineTools,
    navCards,
    chartSpecs,
    proposalIds: Array.from(proposalIdSet),
    revisedProposalIds: Array.from(revisedProposalIdSet),
    copyableText,
    allText,
  }
}
