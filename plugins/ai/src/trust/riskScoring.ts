// No `import 'only-server'` — pure computation, safe to import anywhere.
import type { RiskLevel, RiskAssessment, ExecutionMode, ProposalOperation } from './types'
import type { EffectivePolicy } from '../access/dataAccess'
import type { ResolvedAIOptions } from '../plugin/options'

// ---------------------------------------------------------------------------
// Risk rank lookup (used for comparisons)
// ---------------------------------------------------------------------------

export const RANK: Record<RiskLevel, number> = {
  low: 0,
  medium: 1,
  high: 2,
  critical: 3,
}

// ---------------------------------------------------------------------------
// allowedModesFor — which execution modes are valid for an operation
// ---------------------------------------------------------------------------

export function allowedModesFor(
  operation: ProposalOperation,
  supportsDrafts: boolean,
): ExecutionMode[] {
  if (operation === 'delete') return ['live', 'staged']
  if (operation === 'create' || operation === 'update') {
    return supportsDrafts ? ['live', 'draft', 'staged'] : ['live', 'staged']
  }
  // publish / unpublish
  return ['live']
}

// ---------------------------------------------------------------------------
// Price field regex (§10.6)
// ---------------------------------------------------------------------------

const PRICE_REGEX = /^(compareAt)?[pP]riceIn[A-Z]{3}$/

// ---------------------------------------------------------------------------
// scoreProposalRisk — main scoring function (§10.6)
// ---------------------------------------------------------------------------

export function scoreProposalRisk(input: {
  operation: ProposalOperation
  items: Array<{
    changes: Array<{ path: string; before: unknown; after: unknown }>
    result?: unknown
  }>
  policy: EffectivePolicy
  trust: ResolvedAIOptions['trust']
  originChannel: string
}): RiskAssessment {
  const { operation, items, policy, trust, originChannel } = input

  let level: RiskLevel = 'low'
  const reasons: string[] = []

  // Bump helper: only escalates, never lowers
  const bump = (to: RiskLevel, reason: string): void => {
    if (RANK[to] > RANK[level]) {
      level = to
    }
    if (!reasons.includes(reason)) {
      reasons.push(reason)
    }
  }

  // ------------------------------------------------------------------
  // Critical checks (§10.6 defense-in-depth)
  // ------------------------------------------------------------------

  // Defense-in-depth: assertProposable upstream enforces this, but §10.6 requires
  // the guard here too so scoreProposalRisk is safe to call in isolation.
  if (policy.access !== 'propose') {
    bump('critical', `target collection is not proposable (access: '${policy.access}')`)
  }

  // Delete scoring: critical unless the policy explicitly permits deletes (§10.6)
  if (operation === 'delete') {
    if (policy.allowDelete) {
      bump('high', 'delete operation')
    } else {
      bump('critical', 'delete operation (not permitted by policy)')
    }
  }

  // ------------------------------------------------------------------
  // Bulk / multi-item
  // ------------------------------------------------------------------

  if (items.length > trust.bulkThreshold) {
    bump('high', `bulk operation: ${items.length} items (threshold: ${trust.bulkThreshold})`)
  } else if (items.length > 1) {
    bump('medium', `multi-item operation: ${items.length} items`)
  }

  // ------------------------------------------------------------------
  // Per-item field-level checks
  // ------------------------------------------------------------------

  for (const item of items) {
    for (const change of item.changes) {
      const { path, before, after } = change

      // Price field
      if (PRICE_REGEX.test(path)) {
        const prevNum = Number(before)
        const nextNum = Number(after)
        if (!isNaN(prevNum) && !isNaN(nextNum) && prevNum > 0) {
          const pct = Math.abs((nextNum - prevNum) / prevNum) * 100
          if (pct >= trust.priceChangeThresholdPercent) {
            bump('high', `price change ≥${trust.priceChangeThresholdPercent}% on '${path}'`)
          } else {
            bump('medium', `price change on '${path}'`)
          }
        }
      }

      // Slug change (affects published URLs)
      if (path === 'slug' || path.endsWith('.slug')) {
        bump('medium', 'slug change (affects URLs)')
      }

      // Inventory / stock set to zero
      const isInventoryPath =
        path === 'stock' ||
        path === 'inventory' ||
        path.endsWith('.stock') ||
        path.endsWith('.inventory')
      if (isInventoryPath && (after === 0 || after === '0')) {
        bump('medium', `inventory set to 0 on '${path}'`)
      }
    }
  }

  // ------------------------------------------------------------------
  // Publish / unpublish
  // ------------------------------------------------------------------

  if (operation === 'publish' || operation === 'unpublish') {
    bump('medium', `${operation} operation`)
  }

  // ------------------------------------------------------------------
  // External channel
  // ------------------------------------------------------------------

  if (originChannel !== 'admin') {
    bump('medium', `originated from external channel: ${originChannel}`)
  }

  // ------------------------------------------------------------------
  // Derive final outputs
  // ------------------------------------------------------------------

  const allowedModes = allowedModesFor(operation, policy.supportsDrafts)

  // Cast to RiskLevel prevents TypeScript from narrowing `level` via control-flow analysis
  // (it cannot track mutations inside the `bump` closure).
  const finalLevel = level as RiskLevel
  const requiresCode =
    (finalLevel === 'high' || finalLevel === 'critical') && trust.highRiskRequiresCode

  const externalApprovalAllowed =
    RANK[finalLevel] <= RANK[trust.externalChannelMaxRisk as RiskLevel]

  return {
    level: finalLevel,
    reasons,
    allowedModes,
    requiresCode,
    externalApprovalAllowed,
  }
}
