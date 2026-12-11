import type { AgentContext } from '../agent/context'

export type { AgentContext }

// ---------------------------------------------------------------------------
// Signal interface — the detection result returned to the UI
// ---------------------------------------------------------------------------

export interface Signal {
  /** Stable key, e.g. 'ecommerce.lowStock', 'ai.proposalsAwaitingApproval' */
  key: string
  /** Severity determines visual treatment and ranking */
  severity: 'info' | 'warning' | 'critical'
  /** Bilingual title — counts can be interpolated from evidence */
  title: { en: string; ar: string }
  /** Evidence backing the signal */
  evidence: {
    count?: number
    ids?: string[]
    sample?: Array<{ id: string; label: string }>
  }
  /** Scope for page relevance boosting */
  scope: {
    collection?: string
    global?: string
  }
  /** Actions the user can take */
  action: {
    /** Prompt to send to the AI when clicking "Ask AI" */
    prompt?: string
    /** URL to navigate when clicking "Open" */
    href?: string
  }
}

// ---------------------------------------------------------------------------
// AISignalDefinition — how signals are registered
// ---------------------------------------------------------------------------

export interface AISignalDefinition {
  /** Stable key matching Signal.key */
  key: string
  /** Optional availability check — skipped when returns false */
  isAvailable?: (ctx: AgentContext) => boolean
  /**
   * Detector function. Must read only through ctx.read — runs as the requesting user.
   * Returns zero or more signals. A detector can return multiple signals if it
   * detects multiple conditions (e.g., different severity levels).
   */
  detect(ctx: AgentContext): Promise<Signal[]>
}

// ---------------------------------------------------------------------------
// defineAISignal — identity helper for type inference
// ---------------------------------------------------------------------------

/**
 * Identity helper — gives full type inference for AISignalDefinition
 * while keeping the definition concise at the call site.
 */
export const defineAISignal = (def: AISignalDefinition): AISignalDefinition => def
