import { describe, expect, it, vi } from 'vitest'
import { migrateDescriptions, textToLexicalDescription } from './migrateDescriptions'

describe('migrateDescriptions', () => {
  it('converts plain text into Lexical paragraphs and detects RTL for Arabic', () => {
    const enLexical = textToLexicalDescription('First line\n\nSecond line')
    expect(enLexical.root.direction).toBe('ltr')
    expect(enLexical.root.children).toHaveLength(2)
    expect(enLexical.root.children[0].children[0].text).toBe('First line')

    const arLexical = textToLexicalDescription('وصف الخدمة باللغة العربية')
    expect(arLexical.root.direction).toBe('rtl')
    expect(arLexical.root.children[0].direction).toBe('rtl')
  })

  it('migrates string product descriptions and localized service descriptions while skipping Lexical docs', async () => {
    const update = vi.fn().mockResolvedValue({})
    const find = vi.fn().mockImplementation(async ({ collection }: { collection: string }) => {
      if (collection === 'products') {
        return {
          docs: [
            { id: 'p1', description: 'Legacy product text', _status: 'published' },
            { id: 'p2', description: { root: { type: 'root', children: [] } }, _status: 'draft' },
          ],
          hasNextPage: false,
        }
      }
      return {
        docs: [
          {
            id: 's1',
            description: {
              en: 'English service text',
              ar: 'وصف الخدمة',
            },
          },
        ],
        hasNextPage: false,
      }
    })

    const mockPayload = {
      config: { collections: [{ slug: 'products' }, { slug: 'services' }] },
      find,
      update,
    } as any

    const result = await migrateDescriptions(mockPayload, { silent: true })

    expect(result.success).toBe(true)
    expect(result.migrated).toHaveLength(3)
    expect(result.skipped).toEqual([{ collection: 'products', id: 'p2', reason: 'already-lexical' }])
    expect(update).toHaveBeenCalledTimes(3)
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'products',
        id: 'p1',
        draft: false,
      }),
    )
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'services',
        id: 's1',
        locale: 'ar',
      }),
    )
  })

  it('does not write any updates when dryRun is true', async () => {
    const update = vi.fn()
    const find = vi.fn().mockResolvedValue({
      docs: [{ id: 'p1', description: 'Legacy text' }],
      hasNextPage: false,
    })

    const mockPayload = {
      config: { collections: [{ slug: 'products' }] },
      find,
      update,
    } as any

    const result = await migrateDescriptions(mockPayload, {
      dryRun: true,
      silent: true,
      collections: ['products'],
    })

    expect(result.migrated).toHaveLength(1)
    expect(update).not.toHaveBeenCalled()
  })
})

