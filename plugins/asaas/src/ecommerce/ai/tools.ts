import { z } from 'zod'
import { defineAITool } from '@bunyaan/payload-ai'
import type { AIToolDefinition } from '@bunyaan/payload-ai'

const ecommerce_proposePriceChange = defineAITool({
  name: 'ecommerce_proposePriceChange',
  kind: 'propose',
  description:
    'Propose a price change for a product. Supports setting an absolute price, adjusting by a percentage, or adjusting by a fixed amount. Requires admin approval before taking effect.',
  input: z.object({
    productId: z.string(),
    currency: z.string(),
    change: z.discriminatedUnion('type', [
      z.object({ type: z.literal('set'), value: z.number().nonnegative() }),
      z.object({ type: z.literal('percent'), delta: z.number().min(-100) }),
      z.object({ type: z.literal('amount'), delta: z.number() }),
    ]),
    rationale: z.string(),
  }),
  execute: async (input, ctx) => {
    const fieldName = `priceIn${input.currency.toUpperCase()}`
    const { doc } = await ctx.read.findByID({ collection: 'products', id: input.productId })
    const currentPrice: number = (doc as any)?.[fieldName] ?? 0
    let newPrice: number
    if (input.change.type === 'set') {
      newPrice = input.change.value
    } else if (input.change.type === 'percent') {
      newPrice = currentPrice * (1 + input.change.delta / 100)
    } else {
      newPrice = currentPrice + input.change.delta
    }
    newPrice = Math.max(0, newPrice)
    return ctx.propose.update({
      collection: 'products',
      items: [
        {
          id: input.productId,
          patch: { [fieldName]: newPrice },
          expectedBefore: { [fieldName]: currentPrice },
        },
      ],
      rationale: input.rationale,
    })
  },
})

const ecommerce_proposeInventoryChange = defineAITool({
  name: 'ecommerce_proposeInventoryChange',
  kind: 'propose',
  description:
    'Propose an inventory quantity change for a product. Supports setting an absolute quantity or adjusting by a delta. Requires admin approval before taking effect.',
  input: z.object({
    productId: z.string(),
    change: z.discriminatedUnion('type', [
      z.object({ type: z.literal('set'), value: z.number().int().nonnegative() }),
      z.object({ type: z.literal('adjust'), delta: z.number().int() }),
    ]),
    rationale: z.string(),
  }),
  execute: async (input, ctx) => {
    const { doc } = await ctx.read.findByID({ collection: 'products', id: input.productId })
    const currentInventory: number = (doc as any)?.inventory ?? 0
    let newValue: number
    if (input.change.type === 'set') {
      newValue = input.change.value
    } else {
      newValue = Math.max(0, currentInventory + input.change.delta)
    }
    return ctx.propose.update({
      collection: 'products',
      items: [
        {
          id: input.productId,
          patch: { inventory: newValue },
          expectedBefore: { inventory: currentInventory },
        },
      ],
      rationale: input.rationale,
    })
  },
})

const ecommerce_lowStockReport = defineAITool({
  name: 'ecommerce_lowStockReport',
  kind: 'read',
  description:
    'Returns a list of products whose inventory is at or below the given threshold. Useful for identifying items that need restocking.',
  input: z.object({
    threshold: z.number().int().nonnegative().default(5),
  }),
  execute: async (input, ctx) => {
    const result = await ctx.read.find({
      collection: 'products',
      where: { inventory: { less_than_equal: input.threshold } },
      limit: 50,
      sort: 'inventory',
    })
    return { lowStockProducts: result.docs, totalDocs: result.totalDocs, threshold: input.threshold }
  },
})

export const ecommerceAITools: AIToolDefinition[] = [
  ecommerce_proposePriceChange,
  ecommerce_proposeInventoryChange,
  ecommerce_lowStockReport,
]
