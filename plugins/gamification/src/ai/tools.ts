import { z } from 'zod'
import { defineAITool } from '@bunyaan/payload-ai'
import type { AIToolDefinition } from '@bunyaan/payload-ai'

const gamification_proposeBadge = defineAITool({
  name: 'gamification_proposeBadge',
  kind: 'propose',
  description: 'Propose a new badge with a name, description, award condition, and XP value.',
  input: z.object({
    name: z.string().describe('The display name of the badge'),
    description: z.string().describe('A description of the badge'),
    condition: z.string().describe('Plain language description of when this badge is awarded'),
    xpValue: z.number().int().nonnegative().default(0).describe('XP points awarded when this badge is earned'),
    rationale: z.string().describe('Explanation of why this badge is being proposed'),
  }),
  execute: async (input, ctx) => {
    return ctx.propose.create({
      collection: 'badges',
      items: [
        {
          patch: {
            name: input.name,
            description: input.description,
            condition: input.condition,
            xpValue: input.xpValue,
            active: false,
          },
        },
      ],
      rationale: input.rationale,
    })
  },
})

const gamification_proposeActivityRule = defineAITool({
  name: 'gamification_proposeActivityRule',
  kind: 'propose',
  description: 'Propose a new activity rule that defines XP rewards and cooldowns for a given activity.',
  input: z.object({
    activityKey: z.string().describe('Unique key identifying the activity (e.g. "post_review")'),
    xpReward: z.number().int().nonnegative().describe('XP points awarded for completing this activity'),
    cooldownMinutes: z.number().int().nonnegative().default(0).describe('Minutes before the same user can earn XP for this activity again'),
    maxPerDay: z.number().int().nonnegative().optional().describe('Maximum times per day the user can earn XP for this activity'),
    rationale: z.string().describe('Explanation of why this activity rule is being proposed'),
  }),
  execute: async (input, ctx) => {
    return ctx.propose.create({
      collection: 'activity-rules',
      items: [
        {
          patch: {
            activityKey: input.activityKey,
            xpReward: input.xpReward,
            cooldownMinutes: input.cooldownMinutes,
            ...(input.maxPerDay !== undefined ? { maxPerDay: input.maxPerDay } : {}),
          },
        },
      ],
      rationale: input.rationale,
    })
  },
})

export const gamificationAITools: AIToolDefinition[] = [
  gamification_proposeBadge,
  gamification_proposeActivityRule,
]
