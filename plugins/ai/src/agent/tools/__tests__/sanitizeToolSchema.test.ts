import { describe, expect, it } from 'vitest'
import { asSchema } from 'ai'
import { z } from 'zod'
import { buildToolSet, sanitizeToolJsonSchema } from '../registry'
import { coreTools } from '../core'
import type { AgentContext } from '../defineTool'

function findKeys(node: unknown, targetKeys: Set<string>, path = '$'): string[] {
  const hits: string[] = []
  if (Array.isArray(node)) {
    node.forEach((item, i) => hits.push(...findKeys(item, targetKeys, `${path}[${i}]`)))
    return hits
  }
  if (!node || typeof node !== 'object') return hits

  for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
    if (targetKeys.has(k)) {
      hits.push(`${path}.${k}`)
    }
    if (k === 'format' && v === 'starts_with') {
      hits.push(`${path}.format=starts_with`)
    }
    hits.push(...findKeys(v, targetKeys, `${path}.${k}`))
  }
  return hits
}

const mockCtx = {
  user: { id: 'u1', email: 'admin@example.com', role: 'admin' },
  channel: 'admin',
  conversationId: 'c1',
  locale: 'en',
  timezone: 'UTC',
  now: new Date('2026-12-31T00:00:00.000Z'),
  read: {} as AgentContext['read'],
  propose: {} as AgentContext['propose'],
  schema: { describe: async () => '', list: async () => [] },
  knowledge: { search: async () => [] },
  audit: { toolCall: async () => {} },
  getProposalStatus: async () => null,
} as AgentContext

describe('sanitizeToolJsonSchema and buildToolSet', () => {
  it('strips propertyNames, non-standard formats, and converts oneOf to anyOf', () => {
    const raw = asSchema(
      z.object({
        where: z.record(z.string(), z.unknown()).optional(),
        createdAt: z.string().datetime().optional(),
        actions: z.array(
          z.discriminatedUnion('kind', [
            z.object({ kind: z.literal('prompt'), label: z.string().max(48) }),
            z.object({ kind: z.literal('navigate'), href: z.string().startsWith('/admin') }),
          ]),
        ),
      }),
    ).jsonSchema as Record<string, unknown>

    const sanitized = sanitizeToolJsonSchema(raw)
    expect(findKeys(sanitized, new Set(['propertyNames', 'oneOf']))).toEqual([])
    const str = JSON.stringify(sanitized)
    expect(str).not.toContain('starts_with')
    expect(str).toContain('anyOf')
    expect(str).toContain('"format":"date-time"')
  })

  it('produces portable JSON schemas across all core tools on admin channel', () => {
    const toolSet = buildToolSet(mockCtx, coreTools)
    const names = Object.keys(toolSet)
    expect(names.length).toBeGreaterThanOrEqual(20)

    for (const [name, def] of Object.entries(toolSet)) {
      const schema = asSchema(def.inputSchema).jsonSchema
      const hits = findKeys(schema, new Set(['propertyNames', 'oneOf']))
      expect(hits, `Non-portable schema keys in tool ${name}`).toEqual([])
      expect(JSON.stringify(schema), `starts_with leaked in ${name}`).not.toContain('starts_with')
    }
  })

  it('preserves strict Zod validation for core_suggestActions href constraint', async () => {
    const toolSet = buildToolSet(mockCtx, coreTools)
    const suggestTool = toolSet['core_suggestActions']
    expect(suggestTool).toBeDefined()

    const schema = suggestTool!.inputSchema as {
      validate?: (value: unknown) => Promise<{ success: boolean }> | { success: boolean }
    }
    expect(typeof schema.validate).toBe('function')

    const bad = await schema.validate!({
      actions: [{ kind: 'navigate', label: 'Bad', href: 'https://evil.example' }],
    })
    expect(bad.success).toBe(false)

    const good = await schema.validate!({
      actions: [{ kind: 'navigate', label: 'Products', href: '/admin/collections/products' }],
    })
    expect(good.success).toBe(true)
  })
})
