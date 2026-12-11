import { describe, it, expect } from 'vitest'
import {
  formatFullFieldContent,
  isLexicalDocument,
  lexicalToMarkdown,
} from '../lexicalToReadable'

describe('isLexicalDocument', () => {
  it('detects Lexical root JSON structures and ignores plain values', () => {
    expect(isLexicalDocument({ root: { type: 'root', children: [] } })).toBe(true)
    expect(isLexicalDocument({ root: { children: 'not-array' } })).toBe(false)
    expect(isLexicalDocument('plain string')).toBe(false)
    expect(isLexicalDocument(null)).toBe(false)
    expect(isLexicalDocument([])).toBe(false)
  })
})

describe('lexicalToMarkdown', () => {
  it('renders a complete multi-section blog post Lexical AST without truncating content', () => {
    const lexicalPost = {
      root: {
        type: 'root',
        direction: 'ltr',
        format: '',
        indent: 0,
        version: 1,
        children: [
          {
            type: 'heading',
            tag: 'h2',
            children: [{ type: 'text', text: 'Why Multi-Currency Matters' }],
          },
          {
            type: 'paragraph',
            children: [
              { type: 'text', text: 'Customers expect ' },
              { type: 'text', text: 'transparent pricing', format: 1 },
              { type: 'text', text: ' in their ' },
              { type: 'text', text: 'local currency', format: 2 },
              { type: 'text', text: ' instead of ' },
              { type: 'text', text: 'hidden fees', format: 4 },
              { type: 'text', text: ' using ' },
              { type: 'text', text: 'resolvePrice()', format: 16 },
              { type: 'text', text: '. Read ' },
              {
                type: 'link',
                fields: { url: 'https://example.com/guide' },
                children: [{ type: 'text', text: 'our guide' }],
              },
              { type: 'text', text: '.' },
            ],
          },
          {
            type: 'list',
            listType: 'bullet',
            children: [
              { type: 'listitem', children: [{ type: 'text', text: 'Supports USD, SAR, and AED' }] },
              { type: 'listitem', children: [{ type: 'text', text: 'Zero rounding drift' }] },
            ],
          },
          {
            type: 'list',
            listType: 'number',
            start: 1,
            children: [
              { type: 'listitem', children: [{ type: 'text', text: 'Configure currency' }] },
              { type: 'listitem', children: [{ type: 'text', text: 'Publish post' }] },
            ],
          },
          {
            type: 'quote',
            children: [{ type: 'text', text: 'Clear pricing increases conversion.' }],
          },
          {
            type: 'code',
            language: 'ts',
            children: [{ type: 'text', text: 'const price = resolvePrice(doc)' }],
          },
          { type: 'horizontalrule' },
          {
            type: 'block',
            fields: {
              blockType: 'banner',
              style: 'info',
              content: 'Try this in staging first.',
            },
          },
          {
            type: 'paragraph',
            children: [
              {
                type: 'text',
                text: 'Closing paragraph with full ending text that must never be cut off at 140 characters.',
              },
            ],
          },
        ],
      },
    }

    const md = lexicalToMarkdown(lexicalPost)

    expect(md).toContain('## Why Multi-Currency Matters')
    expect(md).toContain(
      'Customers expect **transparent pricing** in their *local currency* instead of ~~hidden fees~~ using `resolvePrice()`. Read [our guide](https://example.com/guide).',
    )
    expect(md).toContain('- Supports USD, SAR, and AED\n- Zero rounding drift')
    expect(md).toContain('1. Configure currency\n2. Publish post')
    expect(md).toContain('> Clear pricing increases conversion.')
    expect(md).toContain('```ts\nconst price = resolvePrice(doc)\n```')
    expect(md).toContain('---')
    expect(md).toContain('> **[Block: banner]**')
    expect(md).toContain(
      'Closing paragraph with full ending text that must never be cut off at 140 characters.',
    )
  })
})

describe('formatFullFieldContent', () => {
  it('formats Lexical richText as long markdown with word count', () => {
    const res = formatFullFieldContent({
      root: {
        children: [
          {
            type: 'paragraph',
            children: [{ type: 'text', text: 'First paragraph with multiple words here.' }],
          },
        ],
      },
    })

    expect(res.kind).toBe('markdown')
    expect(res.isLong).toBe(true)
    expect(res.content).toBe('First paragraph with multiple words here.')
    expect(res.wordCount).toBe(6)
  })

  it('keeps short scalar strings non-expandable and marks multi-line or long strings expandable', () => {
    const shortRes = formatFullFieldContent('Short Title')
    expect(shortRes.isLong).toBe(false)
    expect(shortRes.kind).toBe('text')

    const longString = 'Paragraph one.\n\nParagraph two with detailed explanation.'
    const longRes = formatFullFieldContent(longString)
    expect(longRes.isLong).toBe(true)
    expect(longRes.kind).toBe('markdown')
    expect(longRes.content).toBe(longString)
  })

  it('formats objects as pretty JSON when large or multi-line', () => {
    const objRes = formatFullFieldContent({ seo: { title: 'Post', description: 'Long SEO text' } })
    expect(objRes.kind).toBe('json')
    expect(objRes.isLong).toBe(true)
    expect(objRes.content).toContain('"description": "Long SEO text"')
  })
})
