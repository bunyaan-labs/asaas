// Trust Layer — core proposal types
// No intra-package dependencies.

// ---------------------------------------------------------------------------
// AuthenticatedUser — lives here so trust/ services have zero agent/ imports.
// Re-exported by agent/types.ts so existing agent-layer code is unchanged.
// ---------------------------------------------------------------------------

export interface AuthenticatedUser {
  id: string
  email: string
  name?: string
  role?: string
}

// ---------------------------------------------------------------------------
// ProposalContext — minimal context interface needed by createProposal.service.ts.
// AgentContext (in agent/context.ts) is structurally assignable to this, so no
// callers need to change.
// ---------------------------------------------------------------------------

export interface ProposalContext {
  readonly user: AuthenticatedUser
  readonly channel: string
  readonly conversationId: string
  readonly locale: 'en' | 'ar'
  readonly timezone: string
  readonly read: {
    findByID(args: {
      collection: string
      id: string
    }): Promise<{ doc: Record<string, unknown> | null }>
  }
}

export type ProposalState =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'expired'
  | 'cancelled'
  | 'scheduled'
  | 'staged'
  | 'applying'
  | 'applied'
  | 'applied_as_draft'
  | 'stale'
  | 'failed'
  | 'published'
  | 'draft_discarded'
  | 'reverted'

export const PROPOSAL_STATES: readonly ProposalState[] = [
  'pending',
  'approved',
  'rejected',
  'expired',
  'cancelled',
  'scheduled',
  'staged',
  'applying',
  'applied',
  'applied_as_draft',
  'stale',
  'failed',
  'published',
  'draft_discarded',
  'reverted',
] as const

export type ExecutionMode = 'live' | 'draft' | 'staged'

export type ProposalOperation = 'create' | 'update' | 'delete' | 'publish' | 'unpublish'

export interface FieldChange {
  path: string
  label: string
  before: unknown
  after: unknown
  display: {
    before: string
    after: string
  }
  kind: 'scalar' | 'relationship' | 'richText' | 'upload' | 'array'
}

export interface ProposalItem {
  documentId: string | null
  documentTitle: string | null
  patch: Record<string, unknown> | null
  changes: FieldChange[]
  expectedBefore: Record<string, unknown> | null
  baseVersionUpdatedAt: string | null
  selected: boolean
  result: unknown
}

export interface ProposalRecord {
  id: string
  shortId: string
  title: string
  state: ProposalState
  operation: ProposalOperation
  targetCollection: string
  items: ProposalItem[]
  goal?: string | null
  rationale: string | null
  risk: {
    level: 'low' | 'medium' | 'high' | 'critical'
    reasons: string[]
  }
  allowedModes: ExecutionMode[]
  executionMode: ExecutionMode | null
  scheduledFor: string | null
  requestedBy: string | { id: string; email?: string; name?: string }
  approvedBy?: string | { id: string; email?: string; name?: string }
  appliedAt?: string | null
  error?: string | null
  expiresAt: string
  timeline: Array<{
    event: string
    at: string
    actor: string
    detail?: unknown
  }>
}

// ---------------------------------------------------------------------------
// Risk types
// ---------------------------------------------------------------------------

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical'

export interface RiskAssessment {
  level: RiskLevel
  reasons: string[]
  allowedModes: ExecutionMode[]
  requiresCode: boolean
  externalApprovalAllowed: boolean
}

// ---------------------------------------------------------------------------
// Staleness & conflict types
// ---------------------------------------------------------------------------

export interface StalenessResult {
  isStale: boolean
  conflicts: Conflict[]
}

export interface Conflict {
  kind: 'changed' | 'precondition' | 'pending-draft'
  path?: string
  expected?: unknown
  actual?: unknown
}

// ---------------------------------------------------------------------------
// Apply / approve result types
// ---------------------------------------------------------------------------

export interface ItemResult {
  documentId: string | null
  operation: ProposalOperation
  success: boolean
  error?: string
}

export interface ApplyResult {
  status: 'applied' | 'applied_as_draft' | 'stale' | 'failed' | 'skipped'
  results?: ItemResult[]
  error?: string
  reason?: string
}

export interface ApproveResult {
  ok: boolean
  state?: ProposalState
  jobId?: string
  error?: string
}

// ---------------------------------------------------------------------------
// View types (admin UI)
// ---------------------------------------------------------------------------

/** Full proposal view for the ProposalCard — extends ProposalRecord with UI extras. */
export interface ProposalView extends Omit<ProposalRecord, 'risk'> {
  risk: {
    level: RiskLevel
    reasons: string[]
    requiresCode: boolean
  }
  collectionLabel: string
  requestedByLabel?: string
  isBulk: boolean
  preconditionWarnings: string[]
  userDefaultMode: ExecutionMode
  scheduleDisplay: string | null
}

/** Condensed row for the proposals table. */
export interface ProposalRow {
  id: string
  shortId: string
  title: string
  state: ProposalState
  operation: ProposalOperation
  collection: string
  collectionLabel: string
  goal: string | null
  rationale: string | null
  itemCount: number
  affectedTitles: string[]
  risk: { level: RiskLevel; reasons: string[] }
  requestedByLabel: string
  firstDocumentId: string | null
  scheduledFor: string | null
  updatedAt: string
}

// ---------------------------------------------------------------------------
// ProposalResult — returned by every ProposalWriter method.
// Lives here so trust/ has zero agent/ imports.
// Re-exported by agent/types.ts for backward compatibility.
// ---------------------------------------------------------------------------

export interface ProposalResult {
  id: string
  shortId: string
  summaryText: string
  risk: { level: RiskLevel; reasons: string[] }
  allowedModes: ExecutionMode[]
}

export interface ProposalRevisionResult {
  ok: boolean
  id?: string
  shortId?: string
  title?: string
  summaryText?: string
  risk?: { level: RiskLevel; reasons: string[] }
  allowedModes?: ExecutionMode[]
  revisionSummary?: string
  error?: string
}

// ---------------------------------------------------------------------------
// ProposalWriter — write facade handed to agent tools.
// Lives here so trust/ has zero agent/ imports.
// Re-exported by agent/types.ts for backward compatibility.
// ---------------------------------------------------------------------------

export interface ProposalWriter {
  update(args: {
    collection: string
    items: Array<{
      id: string
      patch: Record<string, unknown>
      expectedBefore?: Record<string, unknown>
    }>
    goal?: string
    rationale: string
    scheduledFor?: string
  }): Promise<ProposalResult>
  create(args: {
    collection: string
    items: Array<{ patch: Record<string, unknown> }>
    goal?: string
    rationale: string
  }): Promise<ProposalResult>
  delete_(args: {
    collection: string
    items: Array<{ id: string }>
    goal?: string
    rationale: string
  }): Promise<ProposalResult>
  publish(args: {
    collection: string
    items: Array<{ id: string }>
    goal?: string
    rationale: string
  }): Promise<ProposalResult>
  cancel(args: { proposalId: string }): Promise<{ ok: boolean }>
  revise?: (args: {
    proposalId?: string
    shortId?: string
    title?: string
    goal?: string
    rationale?: string
    revisionSummary?: string
    feedback?: string
    items?: Array<{
      documentId?: string | null
      patch: Record<string, unknown>
    }>
  }) => Promise<ProposalRevisionResult>
}
