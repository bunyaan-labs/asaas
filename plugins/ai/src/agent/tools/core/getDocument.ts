import { z } from 'zod'
import { defineAITool } from '../defineTool'

export const getDocument = defineAITool({
  name: 'core_getDocument',
  kind: 'read',
  description:
    'Retrieve the full content of a single document by its ID. ' +
    'Use this when you need complete field data for one specific record, ' +
    'e.g. "show me product ABC123", "what are the details of order X?".',
  input: z.object({
    collection: z.string().describe('The collection slug, e.g. "products", "orders"'),
    id: z.string().describe('The document ID'),
  }),
  execute: async (input, ctx) => ctx.read.findByID(input),
})
