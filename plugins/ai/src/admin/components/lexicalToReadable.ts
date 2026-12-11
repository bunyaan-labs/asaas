/**
 * Helpers that convert long/rich proposal field values (especially Payload
 * Lexical JSON ASTs) into clean, full-length Markdown or formatted JSON so
 * reviewers can read the entire proposed content instead of a 140-char excerpt.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface FormattedFieldContent {
  kind: 'markdown' | 'json' | 'text'
  content: string
  isLong: boolean
  wordCount: number
  charCount: number
}

interface LexicalNode {
  type?: string
  text?: string
  format?: number | string
  tag?: string
  listType?: string
  start?: number
  language?: string
  url?: string
  fields?: Record<string, unknown>
  value?: unknown
  checked?: boolean
  children?: LexicalNode[]
}

// ---------------------------------------------------------------------------
// Lexical Detection & Conversion
// ---------------------------------------------------------------------------

export function isLexicalDocument(val: unknown): val is { root: LexicalNode } {
  if (!val || typeof val !== 'object' || Array.isArray(val)) return false
  const root = (val as { root?: unknown }).root
  if (!root || typeof root !== 'object' || Array.isArray(root)) return false
  return Array.isArray((root as { children?: unknown }).children)
}

function formatTextWithBitmask(text: string, format: number | string | undefined): string {
  if (!text) return ''
  if (typeof format === 'string') {
    // Some serializers pass comma-separated strings
    const flags = format.split(/\s*,\s*/)
    let out = text
    if (flags.includes('code')) out = `\`${out}\``
    if (flags.includes('bold')) out = `**${out}**`
    if (flags.includes('italic')) out = `*${out}*`
    if (flags.includes('strikethrough')) out = `~~${out}~~`
    return out
  }
  if (typeof format !== 'number' || format === 0) return text

  // Preserve leading/trailing whitespace outside emphasis markers
  const match = text.match(/^(\s*)([\s\S]*?)(\s*)$/)
  const lead = match?.[1] ?? ''
  const core = match?.[2] ?? text
  const trail = match?.[3] ?? ''
  if (!core) return text

  let out = core
  if ((format & 16) !== 0) out = `\`${out}\``
  if ((format & 1) !== 0) out = `**${out}**`
  if ((format & 2) !== 0) out = `*${out}*`
  if ((format & 4) !== 0) out = `~~${out}~~`
  return `${lead}${out}${trail}`
}

function renderInlineNodes(nodes: LexicalNode[] | undefined): string {
  if (!Array.isArray(nodes)) return ''

  return nodes
    .map((node) => {
      if (!node || typeof node !== 'object') return ''
      switch (node.type) {
        case 'text':
          return formatTextWithBitmask(node.text ?? '', node.format)
        case 'linebreak':
          return '\n'
        case 'tab':
          return '  '
        case 'link':
        case 'autolink': {
          const url =
            (typeof node.fields?.['url'] === 'string' && node.fields['url']) ||
            (typeof node.url === 'string' && node.url) ||
            ''
          const label = renderInlineNodes(node.children).trim() || url
          return url ? `[${label}](${url})` : label
        }
        case 'relationship': {
          const relVal = node.value as Record<string, unknown> | undefined
          const title = relVal?.['title'] ?? relVal?.['name'] ?? relVal?.['id']
          return title ? String(title) : '(Linked document)'
        }
        default:
          if (typeof node.text === 'string') return formatTextWithBitmask(node.text, node.format)
          if (Array.isArray(node.children)) return renderInlineNodes(node.children)
          return ''
      }
    })
    .join('')
}

function renderListNode(node: LexicalNode, indentLevel = 0): string {
  const items = Array.isArray(node.children) ? node.children : []
  const isOrdered = node.listType === 'number'
  const isCheck = node.listType === 'check'
  const start = typeof node.start === 'number' && node.start > 0 ? node.start : 1
  const indent = '  '.repeat(indentLevel)

  return items
    .map((item, idx) => {
      const marker = isOrdered
        ? `${start + idx}.`
        : isCheck
          ? item.checked
            ? '- [x]'
            : '- [ ]'
          : '-'

      const children = Array.isArray(item.children) ? item.children : []
      const inlineParts: LexicalNode[] = []
      const nestedLists: LexicalNode[] = []

      for (const child of children) {
        if (child?.type === 'list') {
          nestedLists.push(child)
        } else {
          inlineParts.push(child)
        }
      }

      const lineText = renderInlineNodes(inlineParts).replace(/\n+/g, ' ').trim()
      const nestedText = nestedLists.map((nl) => renderListNode(nl, indentLevel + 1)).join('\n')

      return nestedText ? `${indent}${marker} ${lineText}\n${nestedText}` : `${indent}${marker} ${lineText}`
    })
    .filter(Boolean)
    .join('\n')
}

function renderBlockNode(node: LexicalNode): string {
  const fields = node.fields ?? {}
  const blockType = String(fields['blockType'] ?? 'block')
  const details = Object.entries(fields)
    .filter(([key, val]) => key !== 'blockType' && key !== 'id' && val !== null && val !== undefined && val !== '')
    .slice(0, 6)
    .map(([key, val]) => {
      if (isLexicalDocument(val)) return `**${key}:**\n${lexicalToMarkdown(val)}`
      if (typeof val === 'object') return `**${key}:** ${JSON.stringify(val)}`
      return `**${key}:** ${String(val)}`
    })

  if (details.length === 0) return `> **[Block: ${blockType}]**`
  return `> **[Block: ${blockType}]**\n> ${details.join(' · ')}`
}

function renderBlocks(nodes: LexicalNode[] | undefined): string {
  if (!Array.isArray(nodes)) return ''
  const chunks: string[] = []

  for (const node of nodes) {
    if (!node || typeof node !== 'object') continue

    switch (node.type) {
      case 'heading': {
        const match = String(node.tag ?? 'h2').match(/^h([1-6])$/)
        const level = match ? Number.parseInt(match[1]!, 10) : 2
        const text = renderInlineNodes(node.children).trim()
        if (text) chunks.push(`${'#'.repeat(level)} ${text}`)
        break
      }

      case 'paragraph': {
        const text = renderInlineNodes(node.children).trim()
        if (text) chunks.push(text)
        break
      }

      case 'quote': {
        const inner = renderInlineNodes(node.children).trim()
        if (inner) {
          const quoted = inner
            .split('\n')
            .map((line) => `> ${line}`)
            .join('\n')
          chunks.push(quoted)
        }
        break
      }

      case 'list': {
        const listMd = renderListNode(node)
        if (listMd) chunks.push(listMd)
        break
      }

      case 'code': {
        const lang = typeof node.language === 'string' ? node.language : ''
        const codeText = Array.isArray(node.children)
          ? node.children.map((c) => c?.text ?? (c?.type === 'linebreak' ? '\n' : '')).join('')
          : ''
        chunks.push(`\`\`\`${lang}\n${codeText}\n\`\`\``)
        break
      }

      case 'horizontalrule':
        chunks.push('---')
        break

      case 'block':
        chunks.push(renderBlockNode(node))
        break

      case 'upload': {
        const relVal = node.value as Record<string, unknown> | undefined
        const filename = relVal?.['filename'] ?? relVal?.['alt'] ?? relVal?.['id']
        chunks.push(`> **[Media upload${filename ? `: ${String(filename)}` : ''}]**`)
        break
      }

      default: {
        if (Array.isArray(node.children)) {
          const nested = renderBlocks(node.children)
          if (nested) chunks.push(nested)
        } else if (typeof node.text === 'string' && node.text.trim()) {
          chunks.push(formatTextWithBitmask(node.text.trim(), node.format))
        }
      }
    }
  }

  return chunks.join('\n\n')
}

/**
 * Converts a Payload Lexical AST (`{ root: { children: [...] } }`) into full
 * readable Markdown without truncation.
 */
export function lexicalToMarkdown(doc: unknown): string {
  if (!isLexicalDocument(doc)) return ''
  return renderBlocks(doc.root.children).trim()
}

// ---------------------------------------------------------------------------
// Unified Full-Field Formatter
// ---------------------------------------------------------------------------

function countWords(text: string): number {
  const trimmed = text.trim()
  if (!trimmed) return 0
  return trimmed.split(/\s+/).length
}

/**
 * Formats any raw field value (`before` or `after`) for full-content inspection.
 */
export function formatFullFieldContent(
  rawVal: unknown,
  fallbackDisplay?: string,
): FormattedFieldContent {
  if (rawVal === null || rawVal === undefined) {
    const content = fallbackDisplay && fallbackDisplay !== '—' ? fallbackDisplay : ''
    const isLong = content.length > 140 || content.includes('\n')
    return {
      kind: isLong ? 'markdown' : 'text',
      content: content || '—',
      isLong,
      wordCount: countWords(content),
      charCount: content.length,
    }
  }

  if (isLexicalDocument(rawVal)) {
    const md = lexicalToMarkdown(rawVal)
    const content = md || '(Empty rich text document)'
    return {
      kind: 'markdown',
      content,
      isLong: true,
      wordCount: countWords(md),
      charCount: md.length,
    }
  }

  if (typeof rawVal === 'string') {
    const isLong = rawVal.length > 140 || rawVal.includes('\n')
    return {
      kind: isLong ? 'markdown' : 'text',
      content: rawVal,
      isLong,
      wordCount: countWords(rawVal),
      charCount: rawVal.length,
    }
  }

  if (typeof rawVal === 'object') {
    try {
      const json = JSON.stringify(rawVal, null, 2)
      const isLong = json.length > 120 || json.includes('\n')
      return {
        kind: 'json',
        content: json,
        isLong,
        wordCount: countWords(json),
        charCount: json.length,
      }
    } catch {
      const str = String(rawVal)
      return {
        kind: 'text',
        content: str,
        isLong: str.length > 140,
        wordCount: countWords(str),
        charCount: str.length,
      }
    }
  }

  const str = String(rawVal)
  return {
    kind: 'text',
    content: str,
    isLong: str.length > 140,
    wordCount: countWords(str),
    charCount: str.length,
  }
}
