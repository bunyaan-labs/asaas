import { defineAISignal, type Signal } from '../defineSignal'

/**
 * Core signal: Proposals awaiting the current user's approval.
 *
 * Queries the ai-proposals collection for proposals with status 'pending'
 * where the approver matches the current user (or user is an admin who can approve).
 */
export const proposalsAwaitingApproval = defineAISignal({
  key: 'ai.proposalsAwaitingApproval',

  isAvailable: (ctx) => ctx.channel === 'admin',

  async detect(ctx): Promise<Signal[]> {
    const userId = ctx.user.id

    // Query for pending proposals where user is the designated approver
    // or where user can approve based on their role
    const result = await ctx.read.find({
      collection: 'ai-proposals',
      where: {
        and: [
          { state: { equals: 'pending' } },
          {
            or: [
              { approver: { equals: userId } },
              // Also include proposals where any admin can approve
              { approver: { exists: false } },
            ],
          },
        ],
      },
      limit: 10,
      sort: '-createdAt',
    })

    if (result.totalDocs === 0) {
      return []
    }

    // Build sample from results
    type ProposalDoc = { id: unknown; title?: unknown; shortId?: unknown }
    const sample = result.docs.slice(0, 3).map((doc) => {
      const d = doc as ProposalDoc
      return {
        id: String(d.id),
        label: String(d.title ?? d.shortId ?? d.id),
      }
    })

    const signal: Signal = {
      key: 'ai.proposalsAwaitingApproval',
      severity: result.totalDocs >= 5 ? 'warning' : 'info',
      title: {
        en:
          result.totalDocs === 1
            ? '1 proposal awaiting your approval'
            : `${result.totalDocs} proposals awaiting your approval`,
        ar:
          result.totalDocs === 1
            ? 'اقتراح واحد ينتظر موافقتك'
            : `${result.totalDocs} اقتراحات تنتظر موافقتك`,
      },
      evidence: {
        count: result.totalDocs,
        ids: result.docs.map((doc) => String((doc as ProposalDoc).id)),
        sample,
      },
      scope: {
        collection: 'ai-proposals',
      },
      action: {
        prompt: 'Show me the proposals awaiting my approval',
        href: '/admin/collections/ai-proposals?where[state][equals]=pending',
      },
    }

    return [signal]
  },
})
