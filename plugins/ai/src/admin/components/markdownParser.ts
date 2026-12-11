/**
 * Pure, zero-dependency GFM-subset Markdown parser for AI Copilot chat messages.
 *
 * Designed specifically for LLM outputs:
 * - GFM tables with column alignment & escaped pipes
 * - Headings (# .. ######)
 * - Fenced code blocks (``` / ~~~), resilient to unclosed fences while streaming
 * - Ordered & unordered lists (including nested sub-items)
 * - Blockquotes & horizontal rules
 * - Paragraphs with clean single-newline line breaks
 * - Inline bold, italic, bold+italic, strikethrough, inline code, safe links
 * - Preserves snake_case identifiers (e.g. `core_countDocuments`, `price_in_usd`)
 */

// ---------------------------------------------------------------------------
// AST Types
// ---------------------------------------------------------------------------

export type TextAlign = 'left' | 'center' | 'right'

export type InlineNode =
  | { type: 'text'; value: string }
  | { type: 'code'; value: string }
  | { type: 'strong'; children: InlineNode[] }
  | { type: 'em'; children: InlineNode[] }
  | { type: 'del'; children: InlineNode[] }
  | { type: 'link'; href: string; children: InlineNode[] }
  | { type: 'break' }

export interface ListItemNode {
  content: InlineNode[]
  children: MarkdownBlock[]
}

export type MarkdownBlock =
  | { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; children: InlineNode[] }
  | { type: 'paragraph'; children: InlineNode[] }
  | { type: 'code'; language: string; value: string }
  | { type: 'hr' }
  | { type: 'blockquote'; blocks: MarkdownBlock[] }
  | { type: 'list'; ordered: boolean; start: number; items: ListItemNode[] }
  | {
      type: 'table'
      headers: InlineNode[][]
      alignments: Array<TextAlign | undefined>
      rows: InlineNode[][][]
    }

// ---------------------------------------------------------------------------
// URL sanitization
// ---------------------------------------------------------------------------

const SAFE_URL_PROTOCOLS = new Set(['http:', 'https:', 'mailto:'])

export function sanitizeMarkdownHref(rawHref: string): string | null {
  const trimmed = rawHref.trim()
  if (!trimmed) return null

  // Allow relative paths and hash anchors (e.g. /admin/collections/products)
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed
  }
  if (trimmed.startsWith('#')) {
    return trimmed
  }

  try {
    const parsed = new URL(trimmed)
    if (SAFE_URL_PROTOCOLS.has(parsed.protocol)) {
      return trimmed
    }
    return null
  } catch {
    return null
  }
}

// ---------------------------------------------------------------------------
// Inline Parser
// ---------------------------------------------------------------------------

export function parseInlineMarkdown(input: string): InlineNode[] {
  const nodes: InlineNode[] = []
  let i = 0
  const len = input.length

  const pushText = (text: string) => {
    if (!text) return
    const prev = nodes[nodes.length - 1]
    if (prev && prev.type === 'text') {
      prev.value += text
    } else {
      nodes.push({ type: 'text', value: text })
    }
  }

  while (i < len) {
    const ch = input[i]

    // 1. Line break
    if (ch === '\n') {
      nodes.push({ type: 'break' })
      i++
      continue
    }

    // 2. Backslash escape for punctuation
    if (ch === '\\' && i + 1 < len && /[\\`*_{}[\]()#+\-.!|~]/.test(input[i + 1])) {
      pushText(input[i + 1])
      i += 2
      continue
    }

    // 3. Inline code span (`...` or ``...``)
    if (ch === '`') {
      let tickCount = 1
      while (i + tickCount < len && input[i + tickCount] === '`') {
        tickCount++
      }
      const fence = '`'.repeat(tickCount)
      const closeIdx = input.indexOf(fence, i + tickCount)
      if (closeIdx !== -1) {
        let code = input.slice(i + tickCount, closeIdx)
        // Strip single leading/trailing space if wrapped around backticks (CommonMark)
        if (code.length >= 2 && code.startsWith(' ') && code.endsWith(' ') && code.trim().length > 0) {
          code = code.slice(1, -1)
        }
        nodes.push({ type: 'code', value: code })
        i = closeIdx + tickCount
        continue
      }
      // Unclosed backtick(s) — emit literally
      pushText(fence)
      i += tickCount
      continue
    }

    // 4. Markdown link [label](url)
    if (ch === '[') {
      const linkMatch = matchLink(input, i)
      if (linkMatch) {
        const safeHref = sanitizeMarkdownHref(linkMatch.href)
        const labelNodes = parseInlineMarkdown(linkMatch.label)
        if (safeHref) {
          nodes.push({ type: 'link', href: safeHref, children: labelNodes })
        } else {
          // Unsafe protocol — render label as plain formatted text
          nodes.push(...labelNodes)
        }
        i = linkMatch.nextIndex
        continue
      }
    }

    // 5. Bold + Italic (***...*** or ___...___)
    if (
      (input.startsWith('***', i) || input.startsWith('___', i)) &&
      !isMidWordUnderscore(input, i, 3)
    ) {
      const marker = input.slice(i, i + 3)
      const closeIdx = findClosingDelimiter(input, i + 3, marker, marker === '___')
      if (closeIdx !== -1) {
        const inner = input.slice(i + 3, closeIdx)
        nodes.push({
          type: 'strong',
          children: [{ type: 'em', children: parseInlineMarkdown(inner) }],
        })
        i = closeIdx + 3
        continue
      }
    }

    // 6. Bold (**...** or __...__)
    if (
      (input.startsWith('**', i) || input.startsWith('__', i)) &&
      !isMidWordUnderscore(input, i, 2)
    ) {
      const marker = input.slice(i, i + 2)
      const closeIdx = findClosingDelimiter(input, i + 2, marker, marker === '__')
      if (closeIdx !== -1) {
        const inner = input.slice(i + 2, closeIdx)
        nodes.push({ type: 'strong', children: parseInlineMarkdown(inner) })
        i = closeIdx + 2
        continue
      }
    }

    // 7. Strikethrough (~~...~~)
    if (input.startsWith('~~', i)) {
      const closeIdx = findClosingDelimiter(input, i + 2, '~~', false)
      if (closeIdx !== -1) {
        const inner = input.slice(i + 2, closeIdx)
        nodes.push({ type: 'del', children: parseInlineMarkdown(inner) })
        i = closeIdx + 2
        continue
      }
    }

    // 8. Italic (*...* or _..._)
    if ((ch === '*' || ch === '_') && !isMidWordUnderscore(input, i, 1)) {
      // Avoid treating list-like "* " or double "**" as italic
      if (input[i + 1] !== ch && input[i + 1] !== ' ' && input[i + 1] !== '\n') {
        const closeIdx = findClosingDelimiter(input, i + 1, ch, ch === '_')
        if (closeIdx !== -1) {
          const inner = input.slice(i + 1, closeIdx)
          nodes.push({ type: 'em', children: parseInlineMarkdown(inner) })
          i = closeIdx + 1
          continue
        }
      }
    }

    // 9. Plain text — consume until next special character
    pushText(ch)
    i++
  }

  return nodes
}

function isWordChar(ch: string | undefined): boolean {
  return Boolean(ch && /[a-zA-Z0-9]/.test(ch))
}

function isMidWordUnderscore(input: string, index: number, markerLen: number): boolean {
  if (input[index] !== '_') return false
  const prev = index > 0 ? input[index - 1] : undefined
  const next = input[index + markerLen]
  // Prevent snake_case like `core_countDocuments` or `price_in_usd` from opening emphasis
  return isWordChar(prev) && (isWordChar(next) || next === '_')
}

function findClosingDelimiter(
  input: string,
  startIdx: number,
  marker: string,
  requireRightWordBoundary: boolean,
): number {
  const mLen = marker.length
  // Cannot immediately start with whitespace
  if (startIdx >= input.length || input[startIdx] === ' ' || input[startIdx] === '\n') {
    return -1
  }

  let searchFrom = startIdx
  while (searchFrom < input.length) {
    const idx = input.indexOf(marker, searchFrom)
    if (idx === -1) return -1

    // Skip escaped delimiters
    if (idx > 0 && input[idx - 1] === '\\') {
      searchFrom = idx + 1
      continue
    }

    // Skip closing delimiter preceded by whitespace or empty span
    if (idx === startIdx || input[idx - 1] === ' ' || input[idx - 1] === '\n') {
      searchFrom = idx + 1
      continue
    }

    // For single `*` / `_`, don't match inside a longer run like `**`
    if (mLen === 1 && input[idx + 1] === marker) {
      searchFrom = idx + 2
      continue
    }

    // For underscore emphasis, don't close in the middle of a word
    if (requireRightWordBoundary && isWordChar(input[idx + mLen])) {
      searchFrom = idx + 1
      continue
    }

    return idx
  }

  return -1
}

function matchLink(
  input: string,
  startIdx: number,
): { label: string; href: string; nextIndex: number } | null {
  // Find matching ']' allowing nested brackets and inline code
  let depth = 0
  let i = startIdx
  while (i < input.length) {
    const c = input[i]
    if (c === '\\') {
      i += 2
      continue
    }
    if (c === '[') depth++
    else if (c === ']') {
      depth--
      if (depth === 0) break
    } else if (c === '\n') {
      return null
    }
    i++
  }
  if (depth !== 0 || input[i] !== ']' || input[i + 1] !== '(') return null

  const label = input.slice(startIdx + 1, i)
  let j = i + 2
  let parenDepth = 1
  while (j < input.length && parenDepth > 0) {
    const c = input[j]
    if (c === '\\') {
      j += 2
      continue
    }
    if (c === '(') parenDepth++
    else if (c === ')') parenDepth--
    else if (c === '\n') return null
    if (parenDepth > 0) j++
  }

  if (parenDepth !== 0) return null
  const href = input.slice(i + 2, j)
  return { label, href, nextIndex: j + 1 }
}

// ---------------------------------------------------------------------------
// Table Helpers
// ---------------------------------------------------------------------------

function splitTableRow(line: string): string[] {
  let trimmed = line.trim()
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1)
  if (trimmed.endsWith('|') && !trimmed.endsWith('\\|')) trimmed = trimmed.slice(0, -1)

  const cells: string[] = []
  let current = ''
  for (let i = 0; i < trimmed.length; i++) {
    const c = trimmed[i]
    if (c === '\\' && trimmed[i + 1] === '|') {
      current += '|'
      i++
    } else if (c === '`') {
      // Keep pipes inside inline code spans intact
      const close = trimmed.indexOf('`', i + 1)
      if (close !== -1) {
        current += trimmed.slice(i, close + 1)
        i = close
      } else {
        current += c
      }
    } else if (c === '|') {
      cells.push(current.trim())
      current = ''
    } else {
      current += c
    }
  }
  cells.push(current.trim())
  return cells
}

function parseTableSeparator(line: string): Array<TextAlign | undefined> | null {
  const trimmed = line.trim()
  if (!trimmed.includes('|') && !trimmed.includes('-')) return null
  const rawCells = splitTableRow(trimmed)
  if (rawCells.length === 0) return null

  const alignments: Array<TextAlign | undefined> = []
  for (const cell of rawCells) {
    if (!/^:?-{1,}:?$/.test(cell)) return null
    const left = cell.startsWith(':')
    const right = cell.endsWith(':')
    if (left && right) alignments.push('center')
    else if (right) alignments.push('right')
    else if (left) alignments.push('left')
    else alignments.push(undefined)
  }
  return alignments
}

function isTableStart(lines: string[], idx: number): Array<TextAlign | undefined> | null {
  if (idx + 1 >= lines.length) return null
  const headerLine = lines[idx]
  const sepLine = lines[idx + 1]
  if (!headerLine.includes('|')) return null
  const alignments = parseTableSeparator(sepLine)
  if (!alignments) return null
  const headerCells = splitTableRow(headerLine)
  if (headerCells.length === 0) return null
  return alignments
}

// ---------------------------------------------------------------------------
// Block Helpers
// ---------------------------------------------------------------------------

const HEADING_RE = /^(#{1,6})\s+(.+?)\s*#*$/
const HR_RE = /^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/
const FENCE_RE = /^\s{0,3}(`{3,}|~{3,})\s*([^\s`~]*)\s*$/
const BLOCKQUOTE_RE = /^\s{0,3}>\s?(.*)$/
const UNORDERED_ITEM_RE = /^(\s*)([-*+])\s+(.*)$/
const ORDERED_ITEM_RE = /^(\s*)(\d+)[.)]\s+(.*)$/

function isBlockStarter(lines: string[], idx: number): boolean {
  const line = lines[idx]
  if (!line.trim()) return true
  if (FENCE_RE.test(line)) return true
  if (HEADING_RE.test(line)) return true
  if (HR_RE.test(line)) return true
  if (BLOCKQUOTE_RE.test(line)) return true
  if (UNORDERED_ITEM_RE.test(line) || ORDERED_ITEM_RE.test(line)) return true
  if (isTableStart(lines, idx) !== null) return true
  return false
}

// ---------------------------------------------------------------------------
// Main Block Parser
// ---------------------------------------------------------------------------

export function parseMarkdownBlocks(markdown: string): MarkdownBlock[] {
  const normalized = markdown.replace(/\r\n?/g, '\n')
  const lines = normalized.split('\n')
  const blocks: MarkdownBlock[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]

    // Skip blank lines
    if (!line.trim()) {
      i++
      continue
    }

    // 1. Fenced code block
    const fenceMatch = line.match(FENCE_RE)
    if (fenceMatch) {
      const fenceChar = fenceMatch[1][0]
      const fenceLen = fenceMatch[1].length
      const language = fenceMatch[2] ?? ''
      const closeRe = new RegExp(`^\\s{0,3}${fenceChar}{${fenceLen},}\\s*$`)
      const codeLines: string[] = []
      i++
      while (i < lines.length && !closeRe.test(lines[i])) {
        codeLines.push(lines[i])
        i++
      }
      if (i < lines.length) i++ // consume closing fence
      blocks.push({ type: 'code', language, value: codeLines.join('\n') })
      continue
    }

    // 2. GFM Table
    const tableAlignments = isTableStart(lines, i)
    if (tableAlignments) {
      const headerCells = splitTableRow(lines[i])
      const colCount = Math.max(headerCells.length, tableAlignments.length)
      const headers = Array.from({ length: colCount }, (_, colIdx) =>
        parseInlineMarkdown(headerCells[colIdx] ?? ''),
      )
      const alignments = Array.from({ length: colCount }, (_, colIdx) => tableAlignments[colIdx])

      i += 2 // skip header & separator
      const rows: InlineNode[][][] = []
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        // Stop if a new heading/fence/list clearly starts
        if (FENCE_RE.test(lines[i]) || HEADING_RE.test(lines[i])) break
        const rawRow = splitTableRow(lines[i])
        rows.push(
          Array.from({ length: colCount }, (_, colIdx) => parseInlineMarkdown(rawRow[colIdx] ?? '')),
        )
        i++
      }

      blocks.push({ type: 'table', headers, alignments, rows })
      continue
    }

    // 3. Heading
    const headingMatch = line.match(HEADING_RE)
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3 | 4 | 5 | 6
      blocks.push({ type: 'heading', level, children: parseInlineMarkdown(headingMatch[2].trim()) })
      i++
      continue
    }

    // 4. Horizontal rule
    if (HR_RE.test(line)) {
      blocks.push({ type: 'hr' })
      i++
      continue
    }

    // 5. Blockquote
    if (BLOCKQUOTE_RE.test(line)) {
      const quoteLines: string[] = []
      while (i < lines.length) {
        const m = lines[i].match(BLOCKQUOTE_RE)
        if (!m) break
        quoteLines.push(m[1])
        i++
      }
      blocks.push({ type: 'blockquote', blocks: parseMarkdownBlocks(quoteLines.join('\n')) })
      continue
    }

    // 6. List (ordered or unordered)
    const ulMatch = line.match(UNORDERED_ITEM_RE)
    const olMatch = line.match(ORDERED_ITEM_RE)
    if (ulMatch || olMatch) {
      const ordered = Boolean(olMatch)
      const baseIndent = (olMatch ? olMatch[1] : ulMatch![1]).length
      const start = olMatch ? Number.parseInt(olMatch[2], 10) || 1 : 1
      const itemRe = ordered ? ORDERED_ITEM_RE : UNORDERED_ITEM_RE
      const items: ListItemNode[] = []

      while (i < lines.length) {
        const curLine = lines[i]
        if (!curLine.trim()) {
          // Look ahead: continue loose list if next non-blank line is another item at same indent
          let nextIdx = i + 1
          while (nextIdx < lines.length && !lines[nextIdx].trim()) nextIdx++
          if (nextIdx < lines.length) {
            const nextMatch = lines[nextIdx].match(itemRe)
            if (nextMatch && nextMatch[1].length === baseIndent) {
              i = nextIdx
              continue
            }
          }
          break
        }

        const m = curLine.match(itemRe)
        if (!m || m[1].length !== baseIndent) {
          break
        }

        const itemFirstLine = m[3]
        const nestedLines: string[] = []
        i++

        // Consume indented continuation or nested list lines belonging to this item
        while (i < lines.length) {
          const cont = lines[i]
          if (!cont.trim()) {
            // Check if a nested indented line follows the blank line
            let peek = i + 1
            while (peek < lines.length && !lines[peek].trim()) peek++
            if (peek < lines.length) {
              const peekIndent = lines[peek].match(/^(\s*)/)?.[1].length ?? 0
              if (peekIndent > baseIndent) {
                nestedLines.push('')
                i++
                continue
              }
            }
            break
          }

          const contIndent = cont.match(/^(\s*)/)?.[1].length ?? 0
          if (contIndent > baseIndent) {
            nestedLines.push(cont.slice(Math.min(contIndent, baseIndent + 2)))
            i++
            continue
          }

          // Another list item or block at baseIndent or less ends this item
          break
        }

        // Separate plain continuation text from nested sub-blocks (e.g. sub-lists, code blocks)
        const hasNestedBlock = nestedLines.some(
          (l) =>
            UNORDERED_ITEM_RE.test(l) ||
            ORDERED_ITEM_RE.test(l) ||
            FENCE_RE.test(l) ||
            BLOCKQUOTE_RE.test(l),
        )

        if (hasNestedBlock) {
          // Keep leading plain continuation lines with itemFirstLine, parse rest as child blocks
          const firstBlockIdx = nestedLines.findIndex(
            (l) =>
              UNORDERED_ITEM_RE.test(l) ||
              ORDERED_ITEM_RE.test(l) ||
              FENCE_RE.test(l) ||
              BLOCKQUOTE_RE.test(l),
          )
          const leadText = [itemFirstLine, ...nestedLines.slice(0, firstBlockIdx)]
            .map((l) => l.trim())
            .filter(Boolean)
            .join('\n')
          const childBlocks = parseMarkdownBlocks(nestedLines.slice(firstBlockIdx).join('\n'))
          items.push({
            content: parseInlineMarkdown(leadText),
            children: childBlocks,
          })
        } else {
          const fullText = [itemFirstLine, ...nestedLines.map((l) => l.trim())]
            .filter(Boolean)
            .join('\n')
          items.push({
            content: parseInlineMarkdown(fullText),
            children: [],
          })
        }
      }

      blocks.push({ type: 'list', ordered, start, items })
      continue
    }

    // 7. Paragraph — collect contiguous lines until blank line or next block starter
    const paraLines: string[] = [line]
    i++
    while (i < lines.length && !isBlockStarter(lines, i)) {
      paraLines.push(lines[i])
      i++
    }
    blocks.push({
      type: 'paragraph',
      children: parseInlineMarkdown(paraLines.join('\n')),
    })
  }

  return blocks
}
