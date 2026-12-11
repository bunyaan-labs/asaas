import 'only-server'
import type { Payload } from 'payload'
import type { ProposalRecord, ProposalState } from '../trust/types'
import { dispatchOptionalRealtimeNotification } from './realtimeNotify'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type ProposalEventType =
  | 'proposed'
  | 'scheduled'
  | 'reminder'
  | 'started'
  | 'completed'
  | 'draft_saved'
  | 'stale'
  | 'failed'
  | 'expired'
  | 'cancelled'
  | 'rescheduled'

export interface ProposalEventExtra {
  /** Error message for failed events */
  error?: string
  /** Schedule display string for scheduled/reminder/rescheduled events */
  scheduleDisplay?: string
  /** New time for rescheduled events */
  newScheduledFor?: string
  /** Old time for rescheduled events */
  oldScheduledFor?: string
}

// ---------------------------------------------------------------------------
// Status → Event mapping
// ---------------------------------------------------------------------------

const STATE_TO_EVENT: Partial<Record<ProposalState, ProposalEventType>> = {
  scheduled: 'scheduled',
  applying: 'started',
  applied: 'completed',
  applied_as_draft: 'draft_saved',
  stale: 'stale',
  failed: 'failed',
  expired: 'expired',
  cancelled: 'cancelled',
}

// ---------------------------------------------------------------------------
// notifyProposalEvent — §14.5
// ---------------------------------------------------------------------------

/**
 * Sends multi-surface notifications for proposal events.
 *
 * 1. Appends to `timeline` on the proposal
 * 2. Calls `notify()` for realtime/database channels
 * 3. Sends to origin channel adapter (WhatsApp/Telegram)
 * 4. Sends email for `stale`/`failed` events
 */
export async function notifyProposalEvent(
  payload: Payload,
  proposalId: string,
  event: ProposalEventType,
  extra?: ProposalEventExtra,
): Promise<void> {
  // 1. Fetch the proposal
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom slug
  const raw = await payload.findByID({
    collection: 'ai-change-proposals' as any,
    id: proposalId,
    overrideAccess: true,
    depth: 1, // Populate requestedBy
  })
  const proposal = raw as unknown as ProposalRecord

  if (!proposal) {
    console.warn(`[ai:scheduling] Cannot notify: proposal ${proposalId} not found`)
    return
  }

  // 2. Append to timeline
  const existing = proposal.timeline ?? []
  const newTimeline = [
    ...existing,
    {
      event,
      at: new Date().toISOString(),
      actor: 'system',
      detail: extra ?? undefined,
    },
  ]

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom slug
  await payload.update({
    collection: 'ai-change-proposals' as any,
    id: proposalId,
    data: { timeline: newTimeline },
    overrideAccess: true,
  })

  // 3. Build notification content
  const content = buildNotificationContent(proposal, event, extra)

  // 4. Get the recipient user ID
  const recipientId =
    typeof proposal.requestedBy === 'object' && proposal.requestedBy !== null
      ? String(proposal.requestedBy.id)
      : String(proposal.requestedBy)

  // 5. Send to realtime/database via notify() if @bunyaan/payload-realtime is mounted
  try {
    const dispatched = await dispatchOptionalRealtimeNotification(payload, {
      event: `ai.proposal.${event}`,
      channels: ['realtime', 'database'],
      recipients: [{ userId: recipientId }],
      subject: content.subject,
      content: content.body,
      cta: content.cta,
    })
    if (!dispatched) {
      console.log(`[ai:scheduling] Realtime notification for ${event}:`, content.subject)
    }
  } catch (err) {
    console.warn(
      `[ai:scheduling] Realtime notification failed for ${event}:`,
      err instanceof Error ? err.message : err,
    )
  }

  // 6. Send email for stale/failed events
  if (event === 'stale' || event === 'failed') {
    await sendEmailNotification(payload, proposal, event, extra)
  }
}

// ---------------------------------------------------------------------------
// Helper: build notification content
// ---------------------------------------------------------------------------

function buildNotificationContent(
  proposal: ProposalRecord,
  event: ProposalEventType,
  extra?: ProposalEventExtra,
): { subject: string; body: string; cta?: { label: string; url: string } } {
  const shortId = proposal.shortId

  switch (event) {
    case 'scheduled':
      return {
        subject: `🕒 Proposal ${shortId} scheduled`,
        body: `${proposal.title} will be applied ${extra?.scheduleDisplay ?? 'soon'}.`,
        cta: {
          label: 'View proposal',
          url: `/admin/collections/ai-change-proposals/${proposal.id}`,
        },
      }

    case 'reminder':
      return {
        subject: `⏳ In 15 min: ${proposal.title}`,
        body: `Proposal ${shortId} will be applied ${extra?.scheduleDisplay ?? 'soon'}.`,
        cta: {
          label: 'View proposal',
          url: `/admin/collections/ai-change-proposals/${proposal.id}`,
        },
      }

    case 'started':
      return {
        subject: `⚙️ Applying proposal ${shortId}`,
        body: `${proposal.title} is being applied now.`,
      }

    case 'completed':
      return {
        subject: `✅ Proposal ${shortId} applied`,
        body: `${proposal.title} has been successfully applied.`,
        cta: { label: 'View result', url: `/admin/collections/ai-change-proposals/${proposal.id}` },
      }

    case 'draft_saved':
      return {
        subject: `📝 Draft saved: ${shortId}`,
        body: `${proposal.title} has been saved as a draft. Review it in the admin panel.`,
        cta: {
          label: 'Review draft',
          url: `/admin/collections/ai-change-proposals/${proposal.id}`,
        },
      }

    case 'stale':
      return {
        subject: `⚠️ Proposal ${shortId} needs re-confirmation`,
        body: `${proposal.title} could not be applied — the data has changed. Please review and retry.`,
        cta: { label: 'Review', url: `/admin/collections/ai-change-proposals/${proposal.id}` },
      }

    case 'failed':
      return {
        subject: `❌ Proposal ${shortId} failed`,
        body: `${proposal.title} failed: ${extra?.error ?? 'Unknown error'}`,
        cta: {
          label: 'View details',
          url: `/admin/collections/ai-change-proposals/${proposal.id}`,
        },
      }

    case 'expired':
      return {
        subject: `Proposal ${shortId} expired`,
        body: `${proposal.title} was not approved in time and has expired.`,
      }

    case 'cancelled':
      return {
        subject: `Proposal ${shortId} cancelled`,
        body: `${proposal.title} has been cancelled.`,
      }

    case 'rescheduled':
      return {
        subject: `🕒 Proposal ${shortId} rescheduled`,
        body: `${proposal.title} has been rescheduled to ${extra?.scheduleDisplay ?? 'a new time'}.`,
        cta: {
          label: 'View proposal',
          url: `/admin/collections/ai-change-proposals/${proposal.id}`,
        },
      }

    default:
      return {
        subject: `Proposal ${shortId} update`,
        body: `${proposal.title} status: ${event}`,
      }
  }
}

// ---------------------------------------------------------------------------
// Helper: send email notification
// ---------------------------------------------------------------------------

async function sendEmailNotification(
  payload: Payload,
  proposal: ProposalRecord,
  event: ProposalEventType,
  extra?: ProposalEventExtra,
): Promise<void> {
  // Get recipient email
  let email: string | undefined

  if (typeof proposal.requestedBy === 'object' && proposal.requestedBy !== null) {
    email = proposal.requestedBy.email
  } else if (typeof proposal.requestedBy === 'string') {
    // Fetch user to get email
    try {
      const user = await payload.findByID({
        collection: 'users',
        id: proposal.requestedBy,
        overrideAccess: true,
      })
      email = (user as { email?: string }).email
    } catch {
      // User not found — skip email
    }
  }

  if (!email) {
    console.log(`[ai:scheduling] No email for proposal ${proposal.id} recipient`)
    return
  }

  const content = buildNotificationContent(proposal, event, extra)

  try {
    await payload.sendEmail({
      to: email,
      subject: content.subject,
      text: content.body + (content.cta ? `\n\n${content.cta.label}: ${content.cta.url}` : ''),
    })
  } catch (err) {
    console.warn(`[ai:scheduling] Failed to send email:`, err instanceof Error ? err.message : err)
  }
}

// ---------------------------------------------------------------------------
// Export the state-to-event mapping for use in task handlers
// ---------------------------------------------------------------------------

export function getEventForState(state: ProposalState): ProposalEventType | null {
  return STATE_TO_EVENT[state] ?? null
}
