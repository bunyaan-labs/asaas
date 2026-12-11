import { z } from 'zod'
import { defineAITool } from '@bunyaan/payload-ai'
import type { AIToolDefinition } from '@bunyaan/payload-ai'

const marketing_draftNewsletter = defineAITool({
  name: 'marketing_draftNewsletter',
  kind: 'propose',
  description: 'Propose a new newsletter draft with title, subject, and body content.',
  input: z.object({
    title: z.string().describe('The display title of the newsletter'),
    subject: z.string().describe('The email subject line'),
    bodyText: z.string().describe('The body content of the newsletter'),
    rationale: z.string().describe('Explanation of why this newsletter is being proposed'),
  }),
  execute: async (input, ctx) => {
    return ctx.propose.create({
      collection: 'newsletters',
      items: [
        {
          patch: {
            title: input.title,
            subject: input.subject,
            body: input.bodyText,
            _status: 'draft',
          },
        },
      ],
      rationale: input.rationale,
    })
  },
})

const marketing_proposeAnnouncement = defineAITool({
  name: 'marketing_proposeAnnouncement',
  kind: 'propose',
  description: 'Propose a new announcement with optional start and end dates.',
  input: z.object({
    title: z.string().describe('The announcement title'),
    content: z.string().describe('The announcement body content'),
    startDate: z.string().optional().describe('ISO date string for when the announcement starts'),
    endDate: z.string().optional().describe('ISO date string for when the announcement ends'),
    rationale: z.string().describe('Explanation of why this announcement is being proposed'),
  }),
  execute: async (input, ctx) => {
    return ctx.propose.create({
      collection: 'announcements',
      items: [
        {
          patch: {
            title: input.title,
            content: input.content,
            ...(input.startDate ? { startDate: input.startDate } : {}),
            ...(input.endDate ? { endDate: input.endDate } : {}),
          },
        },
      ],
      rationale: input.rationale,
    })
  },
})

export const marketingAITools: AIToolDefinition[] = [
  marketing_draftNewsletter,
  marketing_proposeAnnouncement,
]
