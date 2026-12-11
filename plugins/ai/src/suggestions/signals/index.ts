import type { AISignalDefinition } from '../defineSignal'
import { proposalsAwaitingApproval } from './proposalsAwaitingApproval'
import { draftsNotReviewed } from './draftsNotReviewed'
import { scheduledProposals } from './scheduledProposals'

export { proposalsAwaitingApproval } from './proposalsAwaitingApproval'
export { draftsNotReviewed } from './draftsNotReviewed'
export { scheduledProposals } from './scheduledProposals'

/**
 * Core signals provided by @bunyaan/payload-ai.
 * These are automatically registered when the plugin is installed.
 */
export const coreSignals: AISignalDefinition[] = [
  proposalsAwaitingApproval,
  draftsNotReviewed,
  scheduledProposals,
]
