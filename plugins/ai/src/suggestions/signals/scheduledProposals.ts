import { defineAISignal, type Signal } from '../defineSignal'

/**
 * Core signal: Scheduled proposals in the next 24 hours.
 *
 * Queries ai-proposals with status 'scheduled' and scheduledFor within 24 hours
 * to alert users about upcoming automated changes.
 */
export const scheduledProposals = defineAISignal({
  key: 'ai.scheduledProposals',

  isAvailable: (ctx) => ctx.channel === 'admin',

  async detect(ctx): Promise<Signal[]> {
    // Calculate the date 24 hours from now
    const twentyFourHoursFromNow = new Date(ctx.now.getTime() + 24 * 60 * 60 * 1000)

    // Query for scheduled proposals within the next 24 hours
    const result = await ctx.read.find({
      collection: 'ai-proposals',
      where: {
        and: [
          { state: { equals: 'scheduled' } },
          { scheduledFor: { greater_than: ctx.now.toISOString() } },
          { scheduledFor: { less_than: twentyFourHoursFromNow.toISOString() } },
        ],
      },
      limit: 10,
      sort: 'scheduledFor',
    })

    if (result.totalDocs === 0) {
      return []
    }

    // Build sample from results with scheduled time info
    type ProposalDoc = { id: unknown; title?: unknown; shortId?: unknown; scheduledFor?: unknown }
    const sample = result.docs.slice(0, 3).map((doc) => {
      const d = doc as ProposalDoc
      return {
        id: String(d.id),
        label: String(d.title ?? d.shortId ?? d.id),
      }
    })

    // Determine severity based on how soon the first proposal is scheduled
    const firstScheduledFor = (result.docs[0] as ProposalDoc | undefined)?.scheduledFor
    let severity: Signal['severity'] = 'info'

    if (firstScheduledFor) {
      const scheduledDate = new Date(String(firstScheduledFor))
      const hoursUntil = (scheduledDate.getTime() - ctx.now.getTime()) / (1000 * 60 * 60)

      if (hoursUntil <= 1) {
        severity = 'critical'
      } else if (hoursUntil <= 6) {
        severity = 'warning'
      }
    }

    const signal: Signal = {
      key: 'ai.scheduledProposals',
      severity,
      title: {
        en:
          result.totalDocs === 1
            ? '1 proposal scheduled in the next 24 hours'
            : `${result.totalDocs} proposals scheduled in the next 24 hours`,
        ar:
          result.totalDocs === 1
            ? 'اقتراح واحد مجدول خلال الـ 24 ساعة القادمة'
            : `${result.totalDocs} اقتراحات مجدولة خلال الـ 24 ساعة القادمة`,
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
        prompt: 'Show me the proposals scheduled for today',
        href: '/admin/collections/ai-proposals?where[state][equals]=scheduled',
      },
    }

    return [signal]
  },
})
