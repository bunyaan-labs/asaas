// Agent layer — shared interface types.
// NO `import 'only-server'` — this file is safe to import in type-only contexts.

// AuthenticatedUser is defined in trust/types.ts (so trust/ services don't need to
// import from agent/). Re-exported here so all existing agent-layer imports are stable.
export type { AuthenticatedUser } from '../trust/types'

export interface SafeReader {
  find(args: {
    collection: string
    where?: Record<string, unknown>
    limit?: number
    sort?: string
    page?: number
  }): Promise<{ totalDocs: number; page: number; docs: unknown[] }>
  findByID(args: {
    collection: string
    id: string
  }): Promise<{ doc: Record<string, unknown> | null }>
  count(args: { collection: string; where?: Record<string, unknown> }): Promise<number>
  findGlobal(args: { slug: string }): Promise<Record<string, unknown> | null>
  aggregate(args: {
    collection: string
    where?: Record<string, unknown>
    groupBy: {
      field: string
      bucket: 'none' | 'hour' | 'day' | 'week' | 'month' | 'quarter' | 'year'
    }
    metric: {
      op: 'count' | 'sum' | 'avg' | 'min' | 'max'
      field?: string
    }
    splitBy?: string
    range?: {
      from: string
      to: string
    }
  }): Promise<{
    rows: Array<Record<string, string | number | null>>
    xKey: string
    xKind: 'time' | 'category' | 'number'
    xLabel: string
    series: Array<{
      key: string
      label: string
      format: 'number' | 'currency' | 'percent'
      currency?: string
    }>
    scannedDocs: number
    truncated: boolean
  }>
}

// ProposalResult and ProposalWriter now live in trust/types.ts to break the
// circular import. Re-exported here so all existing agent-layer imports are stable.
export type { ProposalResult, ProposalWriter } from '../trust/types'

export interface KnowledgeHit {
  id: string
  heading: string
  content: string
  score: number
  adminPath?: string
  locale?: string
  source?: string
}
