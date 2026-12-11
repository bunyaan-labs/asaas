import { z } from 'zod'
import { defineAITool } from '@bunyaan/payload-ai'
import type { AIToolDefinition } from '@bunyaan/payload-ai'

const reservations_findAvailability = defineAITool({
  name: 'reservations_findAvailability',
  kind: 'read',
  description:
    'Find existing reservations within a date range, optionally filtered by service or resource. Returns up to 100 results sorted by start time.',
  input: z.object({
    serviceId: z.string().optional(),
    resourceId: z.string().optional(),
    dateFrom: z.string().describe('ISO date string'),
    dateTo: z.string().describe('ISO date string'),
  }),
  execute: async (input, ctx) => {
    return ctx.read.find({
      collection: 'reservations',
      where: {
        and: [
          ...(input.serviceId ? [{ service: { equals: input.serviceId } }] : []),
          ...(input.resourceId ? [{ resource: { equals: input.resourceId } }] : []),
          { startTime: { greater_than_or_equal: input.dateFrom } },
          { startTime: { less_than_or_equal: input.dateTo } },
        ],
      },
      limit: 100,
      sort: 'startTime',
    })
  },
})

const reservations_proposeReschedule = defineAITool({
  name: 'reservations_proposeReschedule',
  kind: 'propose',
  description:
    'Propose rescheduling an existing reservation to a new start and end time. Requires admin approval before applying.',
  input: z.object({
    reservationId: z.string(),
    newStartTime: z.string().describe('ISO datetime string'),
    newEndTime: z.string().describe('ISO datetime string'),
    rationale: z.string(),
  }),
  execute: async (input, ctx) => {
    const { doc } = await ctx.read.findByID({ collection: 'reservations', id: input.reservationId })
    return ctx.propose.update({
      collection: 'reservations',
      items: [
        {
          id: input.reservationId,
          patch: { startTime: input.newStartTime, endTime: input.newEndTime },
          expectedBefore: { startTime: (doc as any)?.startTime },
        },
      ],
      rationale: input.rationale,
    })
  },
})

export const reservationsAITools: AIToolDefinition[] = [
  reservations_findAvailability,
  reservations_proposeReschedule,
]
