import { describe, it, expect } from 'vitest'
import {
  parseInlineMarkdown,
  parseMarkdownBlocks,
  sanitizeMarkdownHref,
} from '../markdownParser'
import { formatToolLabel, partitionAssistantParts } from '../messageParts'

describe('parseMarkdownBlocks', () => {
  it('parses a realistic AI revenue summary with GFM table, bold, inline code, and bullet lists', () => {
    const sample = [
      "I checked all the revenue-related collections, but there's no payment data to calculate from. Here's what I found:",
      '',
      '| Collection | Records |',
      '|---|---|',
      '| `transactions` | 0 |',
      '| `orders` | 0 |',
      '| `subscriptions` | 0 |',
      '| `refunds` | 0 |',
      '| `carts` | 0 |',
      '',
      '**Revenue in the last 45 days: $0.00** — because no orders or transactions have been recorded at all.',
      '',
      'A few notes:',
      '- There **are** 16 `reservations` (bookings), but the reservations collection does not store a payment amount.',
      '- Revenue may be tracked in an external system.',
      '',
      'Would you like me to:',
      '- **Look at the 16 reservations** to see booking activity?',
      '- **Check the products/pricing setup** to verify the store is configured correctly?',
      '',
      'Let me know how you would like to proceed.',
    ].join('\n')

    const blocks = parseMarkdownBlocks(sample)

    expect(blocks.map((b) => b.type)).toEqual([
      'paragraph',
      'table',
      'paragraph',
      'paragraph',
      'list',
      'paragraph',
      'list',
      'paragraph',
    ])

    const table = blocks[1]
    expect(table.type).toBe('table')
    if (table.type === 'table') {
      expect(table.headers).toHaveLength(2)
      expect(table.rows).toHaveLength(5)
      expect(table.rows[0][0]).toEqual([{ type: 'code', value: 'transactions' }])
      expect(table.rows[0][1]).toEqual([{ type: 'text', value: '0' }])
    }

    const summaryPara = blocks[2]
    expect(summaryPara.type).toBe('paragraph')
    if (summaryPara.type === 'paragraph') {
      expect(summaryPara.children[0]).toEqual({
        type: 'strong',
        children: [{ type: 'text', value: 'Revenue in the last 45 days: $0.00' }],
      })
    }

    const notesList = blocks[4]
    expect(notesList.type).toBe('list')
    if (notesList.type === 'list') {
      expect(notesList.ordered).toBe(false)
      expect(notesList.items).toHaveLength(2)
      expect(notesList.items[0].content).toContainEqual({
        type: 'strong',
        children: [{ type: 'text', value: 'are' }],
      })
      expect(notesList.items[0].content).toContainEqual({
        type: 'code',
        value: 'reservations',
      })
    }
  })

  it('parses table column alignments and keeps pipes inside inline code spans', () => {
    const md = [
      '| Field | Type | Count |',
      '|:---|:---:|---:|',
      '| `a | b` | union | 42 |',
    ].join('\n')

    const blocks = parseMarkdownBlocks(md)
    expect(blocks).toHaveLength(1)
    const table = blocks[0]
    expect(table.type).toBe('table')
    if (table.type === 'table') {
      expect(table.alignments).toEqual(['left', 'center', 'right'])
      expect(table.rows[0][0]).toEqual([{ type: 'code', value: 'a | b' }])
      expect(table.rows[0][1]).toEqual([{ type: 'text', value: 'union' }])
      expect(table.rows[0][2]).toEqual([{ type: 'text', value: '42' }])
    }
  })

  it('parses headings, blockquotes, horizontal rules, ordered lists, and nested sub-lists', () => {
    const md = [
      '## Summary',
      '',
      '> Important note about **drafts**.',
      '',
      '---',
      '',
      '1. First step',
      '   - Nested detail',
      '2. Second step',
    ].join('\n')

    const blocks = parseMarkdownBlocks(md)
    expect(blocks.map((b) => b.type)).toEqual(['heading', 'blockquote', 'hr', 'list'])

    const heading = blocks[0]
    expect(heading.type === 'heading' && heading.level).toBe(2)

    const list = blocks[3]
    expect(list.type).toBe('list')
    if (list.type === 'list') {
      expect(list.ordered).toBe(true)
      expect(list.items).toHaveLength(2)
      expect(list.items[0].children).toHaveLength(1)
      expect(list.items[0].children[0].type).toBe('list')
    }
  })

  it('parses closed and streaming unclosed fenced code blocks without parsing inner markdown', () => {
    const closed = '```ts\nconst x = **not bold**\n```'
    const closedBlocks = parseMarkdownBlocks(closed)
    expect(closedBlocks).toEqual([
      { type: 'code', language: 'ts', value: 'const x = **not bold**' },
    ])

    const streaming = '```json\n{"total": 100'
    const streamingBlocks = parseMarkdownBlocks(streaming)
    expect(streamingBlocks).toEqual([{ type: 'code', language: 'json', value: '{"total": 100' }])
  })
})

describe('parseInlineMarkdown', () => {
  it('preserves snake_case identifiers without turning underscores into italics', () => {
    const nodes = parseInlineMarkdown('Called core_countDocuments on price_in_usd and _italic_.')
    expect(nodes).toEqual([
      { type: 'text', value: 'Called core_countDocuments on price_in_usd and ' },
      { type: 'em', children: [{ type: 'text', value: 'italic' }] },
      { type: 'text', value: '.' },
    ])
  })

  it('sanitizes unsafe URL protocols in links while allowing safe URLs and admin routes', () => {
    expect(sanitizeMarkdownHref('https://example.com/docs')).toBe('https://example.com/docs')
    expect(sanitizeMarkdownHref('/admin/collections/products')).toBe('/admin/collections/products')
    expect(sanitizeMarkdownHref('javascript:alert(1)')).toBeNull()
    expect(sanitizeMarkdownHref('data:text/html,<script>alert(1)</script>')).toBeNull()
    expect(sanitizeMarkdownHref('//evil.example.com')).toBeNull()

    const safeNodes = parseInlineMarkdown('[Products](/admin/collections/products)')
    expect(safeNodes).toEqual([
      {
        type: 'link',
        href: '/admin/collections/products',
        children: [{ type: 'text', value: 'Products' }],
      },
    ])

    const blockedNodes = parseInlineMarkdown('[Click](javascript:alert(1))')
    expect(blockedNodes).toEqual([{ type: 'text', value: 'Click' }])
  })

  it('parses bold, italic, bold+italic, strikethrough, and inline code', () => {
    const nodes = parseInlineMarkdown('***both*** **bold** *italic* ~~old~~ `code`')
    expect(nodes).toEqual([
      { type: 'strong', children: [{ type: 'em', children: [{ type: 'text', value: 'both' }] }] },
      { type: 'text', value: ' ' },
      { type: 'strong', children: [{ type: 'text', value: 'bold' }] },
      { type: 'text', value: ' ' },
      { type: 'em', children: [{ type: 'text', value: 'italic' }] },
      { type: 'text', value: ' ' },
      { type: 'del', children: [{ type: 'text', value: 'old' }] },
      { type: 'text', value: ' ' },
      { type: 'code', value: 'code' },
    ])
  })
})

describe('partitionAssistantParts', () => {
  it('separates intermediate tool narration from the final answer in AI SDK v5 multi-step parts', () => {
    const parts = [
      { type: 'step-start' },
      {
        type: 'text',
        text: "I'll check the transactions data to calculate that. Let me first look at the schema.",
      },
      {
        type: 'tool-core_describeCollection',
        toolCallId: 'call_1',
        state: 'output-available',
        input: { slug: 'transactions' },
        output: { summary: 'transactions schema' },
      },
      { type: 'step-start' },
      {
        type: 'text',
        text: 'The `transactions` collection is empty (0 records). Let me check `orders`.',
      },
      {
        type: 'tool-core_countDocuments',
        toolCallId: 'call_2',
        state: 'output-available',
        input: { collection: 'orders' },
        output: { count: 0 },
      },
      { type: 'step-start' },
      {
        type: 'text',
        text: '**Revenue in the last 45 days: $0.00**',
      },
    ]

    const result = partitionAssistantParts(parts)

    expect(result.answerTexts).toEqual(['**Revenue in the last 45 days: $0.00**'])
    expect(result.progressSteps).toHaveLength(4)
    expect(result.progressSteps[0]).toEqual({
      kind: 'text',
      text: "I'll check the transactions data to calculate that. Let me first look at the schema.",
    })
    expect(result.progressSteps[1]).toEqual({
      kind: 'tool',
      toolName: 'core_describeCollection',
      label: 'Inspected schema',
      state: 'output-available',
    })
    expect(result.copyableText).toBe('**Revenue in the last 45 days: $0.00**')
  })

  it('keeps NavigationCard and ChartCard visible outside collapsed steps', () => {
    const chartSpec = {
      type: 'bar',
      title: 'Orders per day',
      x: { key: '_x', label: 'Date', kind: 'time' },
      series: [{ key: '_value', label: 'Count', format: 'number' }],
      rows: [{ _x: '2026-12-01', _value: 5 }],
      meta: { source: 'query', scannedDocs: 5, truncated: false },
    }

    const parts = [
      {
        type: 'tool-core_chartQuery',
        toolCallId: 'call_chart',
        state: 'output-available',
        output: { chart: chartSpec },
      },
      {
        type: 'tool-core_navigateTo',
        toolCallId: 'call_nav',
        state: 'output-available',
        output: { action: 'navigate', href: '/admin/collections/orders', description: 'Orders' },
      },
      { type: 'text', text: 'Here is your chart and link to Orders.' },
    ]

    const result = partitionAssistantParts(parts)
    expect(result.chartSpecs).toEqual([chartSpec])
    expect(result.navCards).toEqual([{ href: '/admin/collections/orders', description: 'Orders' }])
    expect(result.answerTexts).toEqual(['Here is your chart and link to Orders.'])
  })

  it('keeps live step texts and tool pills visible while streaming before final answer arrives', () => {
    const parts = [
      { type: 'text', text: 'Checking orders collection...' },
      {
        type: 'tool-core_countDocuments',
        toolCallId: 'call_1',
        state: 'input-available',
        input: { collection: 'orders' },
      },
    ]

    const result = partitionAssistantParts(parts)
    expect(result.progressSteps).toHaveLength(0)
    expect(result.answerTexts).toEqual(['Checking orders collection...'])
    expect(result.inlineTools).toEqual([
      { toolName: 'core_countDocuments', label: 'Counted records', state: 'input-available' },
    ])
  })

  it('humanizes custom tool names cleanly', () => {
    expect(formatToolLabel('core_describeCollection')).toBe('Inspected schema')
    expect(formatToolLabel('reservations_listUpcoming')).toBe('List upcoming')
  })

  it('extracts proposalIds from AI SDK v5 propose tool outputs even without full ID in text', () => {
    const parts = [
      {
        type: 'tool-core_proposeUpdate',
        toolCallId: 'call_prop',
        state: 'output-available',
        output: {
          id: '69918b3714d3d549d8000001',
          shortId: 'A1B2',
          summaryText: 'Update Product...',
          risk: { level: 'low', reasons: [] },
          allowedModes: ['live', 'draft', 'staged'],
        },
      },
      { type: 'text', text: 'I drafted proposal #A1B2 for you to review.' },
    ]

    const result = partitionAssistantParts(parts)
    expect(result.proposalIds).toEqual(['69918b3714d3d549d8000001'])
    expect(result.answerTexts).toEqual(['I drafted proposal #A1B2 for you to review.'])
  })
})
