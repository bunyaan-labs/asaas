import type { ProposalItem, FieldChange } from './trust/types'

/**
 * Thrown when the AI produces input that the user should see as an actionable error
 * (e.g. the user asked to update a field that does not exist).
 */
export class ToolUserError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ToolUserError'
  }
}

/**
 * Thrown during proposal application when the document has changed since the
 * proposal was created, making the stored patch potentially unsafe.
 */
export class StaleProposalError extends Error {
  constructor(
    public readonly item: ProposalItem,
    public readonly conflicts: FieldChange[],
  ) {
    super(
      `Proposal item for document "${item.documentId ?? 'unknown'}" is stale — ` +
        `${conflicts.length} field(s) changed since the proposal was created.`,
    )
    this.name = 'StaleProposalError'
  }
}

/**
 * Thrown when the configured monthly token budget would be exceeded by the
 * current request.
 */
export class BudgetExceededError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'BudgetExceededError'
  }
}

/**
 * Thrown when the AI plugin is misconfigured (e.g. no model slot configured,
 * encryption key missing, etc.).
 */
export class AIConfigError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AIConfigError'
  }
}
