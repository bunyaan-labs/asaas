import { z } from 'zod'
import { defineAITool } from '@bunyaan/payload-ai'
import type { AIToolDefinition } from '@bunyaan/payload-ai'

const social_summarizeReviews = defineAITool({
  name: 'social_summarizeReviews',
  kind: 'read',
  description: 'Summarize ratings and reviews for a given target document, returning total count, average score, and sample comments.',
  input: z.object({
    targetCollection: z.string().describe('The slug of the collection the target document belongs to'),
    targetId: z.string().describe('The ID of the target document'),
  }),
  execute: async (input, ctx) => {
    const result = await ctx.read.find({
      collection: 'social-ratings',
      where: {
        and: [
          { 'target.collection': { equals: input.targetCollection } },
          { 'target.id': { equals: input.targetId } },
        ],
      },
      limit: 100,
    })
    const reviews = result.docs as Array<Record<string, unknown>>
    const scores = reviews.map((r) => Number(r.score ?? 0)).filter((s) => s > 0)
    const avgScore = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0
    return {
      totalReviews: result.totalDocs,
      averageScore: Math.round(avgScore * 10) / 10,
      sampleComments: reviews.slice(0, 5).map((r) => r.comment ?? r.body ?? ''),
    }
  },
})

const social_draftReviewReply = defineAITool({
  name: 'social_draftReviewReply',
  kind: 'propose',
  description: 'Propose a new reply to a review. Creates a draft reply document in social-review-replies.',
  input: z.object({
    reviewId: z.string().describe('The ID of the review to reply to'),
    replyText: z.string().max(1000).describe('The text content of the reply'),
    rationale: z.string().describe('Explanation of why this reply is being proposed'),
  }),
  execute: async (input, ctx) => {
    return ctx.propose.create({
      collection: 'social-review-replies',
      items: [{ patch: { review: input.reviewId, body: input.replyText } }],
      rationale: input.rationale,
    })
  },
})

const social_flagReview = defineAITool({
  name: 'social_flagReview',
  kind: 'propose',
  description: 'Propose flagging a review as inappropriate, adding a flag reason.',
  input: z.object({
    reviewId: z.string().describe('The ID of the review to flag'),
    reason: z.string().describe('The reason for flagging this review'),
    rationale: z.string().describe('Explanation of why this flag is being proposed'),
  }),
  execute: async (input, ctx) => {
    return ctx.propose.update({
      collection: 'social-ratings',
      items: [{ id: input.reviewId, patch: { flagged: true, flagReason: input.reason } }],
      rationale: input.rationale,
    })
  },
})

export const socialAITools: AIToolDefinition[] = [
  social_summarizeReviews,
  social_draftReviewReply,
  social_flagReview,
]
