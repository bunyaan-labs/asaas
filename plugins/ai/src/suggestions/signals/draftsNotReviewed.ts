import { defineAISignal, type Signal } from '../defineSignal'

/**
 * Core signal: AI-created drafts not reviewed after 3 days.
 *
 * Queries for documents that were created by the AI (have ai metadata)
 * and are still in draft status after 3 days without being reviewed.
 */
export const draftsNotReviewed = defineAISignal({
  key: 'ai.draftsNotReviewed',

  isAvailable: (ctx) => ctx.channel === 'admin',

  async detect(ctx): Promise<Signal[]> {
    // Calculate the date 3 days ago
    const threeDaysAgo = new Date(ctx.now.getTime() - 3 * 24 * 60 * 60 * 1000)

    // Query for applied proposals that created drafts more than 3 days ago
    // These represent AI-created content that hasn't been published/reviewed
    const result = await ctx.read.find({
      collection: 'ai-proposals',
      where: {
        and: [
          { state: { equals: 'applied_as_draft' } },
          { appliedAt: { less_than: threeDaysAgo.toISOString() } },
          // Ensure the proposal has AI metadata indicating it created content
          { 'operations.0.type': { equals: 'create' } },
        ],
      },
      limit: 10,
      sort: 'appliedAt',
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
      key: 'ai.draftsNotReviewed',
      severity: result.totalDocs >= 3 ? 'warning' : 'info',
      title: {
        en:
          result.totalDocs === 1
            ? '1 AI draft not reviewed for over 3 days'
            : `${result.totalDocs} AI drafts not reviewed for over 3 days`,
        ar:
          result.totalDocs === 1
            ? 'مسودة واحدة من الذكاء الاصطناعي لم تُراجع منذ أكثر من 3 أيام'
            : `${result.totalDocs} مسودات من الذكاء الاصطناعي لم تُراجع منذ أكثر من 3 أيام`,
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
        prompt: 'Show me AI drafts that need review',
        href: '/admin/collections/ai-proposals?where[state][equals]=applied_as_draft',
      },
    }

    return [signal]
  },
})
