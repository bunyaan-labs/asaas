import { z } from 'zod'
import { defineAITool } from '@bunyaan/payload-ai'
import type { AIToolDefinition } from '@bunyaan/payload-ai'

const categorization_suggestCategories = defineAITool({
  name: 'categorization_suggestCategories',
  kind: 'read',
  description: 'Suggest relevant categories for a piece of content based on title and body text.',
  input: z.object({
    contentTitle: z.string().describe('The title of the content to categorize'),
    contentBody: z.string().optional().describe('The body text of the content to categorize'),
    limit: z.number().int().min(1).max(10).default(5).describe('Maximum number of suggestions to return'),
  }),
  execute: async (input, ctx) => {
    const result = await ctx.read.find({
      collection: 'categories',
      where: {},
      limit: 100,
    })
    const allCats = result.docs as Array<Record<string, unknown>>
    const scored = allCats
      .map((cat) => {
        const name = String(cat.title ?? cat.name ?? '').toLowerCase()
        const matchScore =
          (input.contentTitle.toLowerCase().includes(name) ? 2 : 0) +
          ((input.contentBody ?? '').toLowerCase().includes(name) ? 1 : 0)
        return { ...cat, _matchScore: matchScore }
      })
      .sort((a, b) => b._matchScore - a._matchScore)
      .slice(0, input.limit)
    return { suggestedCategories: scored, totalAvailable: result.totalDocs }
  },
})

const categorization_suggestTags = defineAITool({
  name: 'categorization_suggestTags',
  kind: 'read',
  description: 'Suggest relevant tags for a piece of content based on title and body text.',
  input: z.object({
    contentTitle: z.string().describe('The title of the content to tag'),
    contentBody: z.string().optional().describe('The body text of the content to tag'),
    limit: z.number().int().min(1).max(20).default(8).describe('Maximum number of tag suggestions to return'),
  }),
  execute: async (input, ctx) => {
    const result = await ctx.read.find({
      collection: 'tags',
      where: {},
      limit: 200,
    })
    const allTags = result.docs as Array<Record<string, unknown>>
    const text = `${input.contentTitle} ${input.contentBody ?? ''}`.toLowerCase()
    const scored = allTags
      .map((tag) => {
        const name = String(tag.tag ?? tag.name ?? tag.title ?? '').toLowerCase()
        const matchScore = text.includes(name) ? 1 : 0
        return { ...tag, _matchScore: matchScore }
      })
      .filter((t) => t._matchScore > 0)
      .slice(0, input.limit)
    return { suggestedTags: scored, totalAvailable: result.totalDocs }
  },
})

export const categorizationAITools: AIToolDefinition[] = [
  categorization_suggestCategories,
  categorization_suggestTags,
]
