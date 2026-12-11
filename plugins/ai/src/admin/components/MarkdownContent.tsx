'use client'

import React, { useMemo, useState } from 'react'
import {
  parseMarkdownBlocks,
  type InlineNode,
  type MarkdownBlock,
  type TextAlign,
} from './markdownParser'

export interface MarkdownContentProps {
  content: string
  /** Muted compact variant for collapsible intermediate reasoning steps */
  compact?: boolean
}

const MONO_FONT =
  'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace'

const HEADING_STYLES: Record<1 | 2 | 3 | 4 | 5 | 6, React.CSSProperties> = {
  1: { fontSize: '17px', fontWeight: 700, margin: '14px 0 8px', lineHeight: 1.35 },
  2: { fontSize: '15.5px', fontWeight: 700, margin: '13px 0 7px', lineHeight: 1.38 },
  3: { fontSize: '14.5px', fontWeight: 600, margin: '12px 0 6px', lineHeight: 1.4 },
  4: { fontSize: '13.5px', fontWeight: 600, margin: '10px 0 5px', lineHeight: 1.45 },
  5: { fontSize: '13px', fontWeight: 600, margin: '8px 0 4px', lineHeight: 1.45 },
  6: {
    fontSize: '12.5px',
    fontWeight: 600,
    margin: '8px 0 4px',
    lineHeight: 1.45,
    color: 'var(--theme-elevation-600, #4b5563)',
  },
}

/**
 * Renders formatted Markdown (tables, lists, headings, code blocks, inline code,
 * bold/italic/strikethrough, blockquotes, links) using Payload theme CSS variables.
 */
export function MarkdownContent({ content, compact = false }: MarkdownContentProps) {
  const blocks = useMemo(() => parseMarkdownBlocks(content), [content])

  if (blocks.length === 0) return null

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: compact ? '6px' : '10px',
        fontSize: compact ? '12.5px' : '13.5px',
        lineHeight: compact ? 1.5 : 1.62,
        color: compact ? 'var(--theme-elevation-600, #4b5563)' : 'var(--theme-text, #111)',
        wordBreak: 'break-word',
      }}
    >
      {blocks.map((block, idx) => (
        <BlockRenderer key={idx} block={block} isFirst={idx === 0} />
      ))}
    </div>
  )
}

function BlockRenderer({ block, isFirst }: { block: MarkdownBlock; isFirst: boolean }) {
  switch (block.type) {
    case 'heading': {
      const Tag = `h${block.level}` as 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'
      const baseStyle = HEADING_STYLES[block.level]
      return (
        <Tag
          style={{
            ...baseStyle,
            marginTop: isFirst ? 0 : baseStyle.margin?.toString().split(' ')[0],
            marginBottom: 0,
            color: baseStyle.color ?? 'var(--theme-text, #111)',
          }}
        >
          <InlineList nodes={block.children} />
        </Tag>
      )
    }

    case 'paragraph':
      return (
        <p style={{ margin: 0 }}>
          <InlineList nodes={block.children} />
        </p>
      )

    case 'code':
      return <CodeBlock language={block.language} value={block.value} />

    case 'hr':
      return (
        <hr
          style={{
            border: 'none',
            borderTop: '1px solid var(--theme-elevation-200, #e5e7eb)',
            margin: '4px 0',
          }}
        />
      )

    case 'blockquote':
      return (
        <blockquote
          style={{
            margin: 0,
            padding: '6px 12px',
            borderInlineStart: '3px solid var(--theme-elevation-300, #d1d5db)',
            background: 'var(--theme-elevation-100, rgba(0,0,0,0.03))',
            borderRadius: '0 6px 6px 0',
            color: 'var(--theme-elevation-700, #374151)',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
          }}
        >
          {block.blocks.map((child, idx) => (
            <BlockRenderer key={idx} block={child} isFirst={idx === 0} />
          ))}
        </blockquote>
      )

    case 'list': {
      const ListTag = block.ordered ? 'ol' : 'ul'
      return (
        <ListTag
          start={block.ordered && block.start !== 1 ? block.start : undefined}
          style={{
            margin: 0,
            paddingInlineStart: '20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '5px',
          }}
        >
          {block.items.map((item, idx) => (
            <li key={idx} style={{ paddingInlineStart: '2px' }}>
              <div>
                <InlineList nodes={item.content} />
              </div>
              {item.children.length > 0 && (
                <div style={{ marginTop: '5px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  {item.children.map((child, cIdx) => (
                    <BlockRenderer key={cIdx} block={child} isFirst={cIdx === 0} />
                  ))}
                </div>
              )}
            </li>
          ))}
        </ListTag>
      )
    }

    case 'table':
      return (
        <div
          style={{
            overflowX: 'auto',
            borderRadius: '8px',
            border: '1px solid var(--theme-elevation-200, #e5e7eb)',
            background: 'var(--theme-bg, #fff)',
          }}
        >
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: '12.5px',
              lineHeight: 1.45,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <thead>
              <tr
                style={{
                  background: 'var(--theme-elevation-100, #f3f4f6)',
                  borderBottom: '1px solid var(--theme-elevation-200, #e5e7eb)',
                }}
              >
                {block.headers.map((cell, cIdx) => (
                  <th
                    key={cIdx}
                    style={{
                      padding: '7px 10px',
                      textAlign: resolveAlign(block.alignments[cIdx]),
                      fontWeight: 600,
                      color: 'var(--theme-text, #111)',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <InlineList nodes={cell} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, rIdx) => (
                <tr
                  key={rIdx}
                  style={{
                    background:
                      rIdx % 2 === 1
                        ? 'var(--theme-elevation-50, rgba(0,0,0,0.02))'
                        : 'transparent',
                    borderTop:
                      rIdx === 0 ? 'none' : '1px solid var(--theme-elevation-150, #e5e7eb)',
                  }}
                >
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      style={{
                        padding: '6px 10px',
                        textAlign: resolveAlign(block.alignments[cIdx]),
                        color: 'var(--theme-text, #111)',
                        verticalAlign: 'top',
                      }}
                    >
                      <InlineList nodes={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
  }
}

function resolveAlign(align: TextAlign | undefined): React.CSSProperties['textAlign'] {
  if (align === 'center') return 'center'
  if (align === 'right') return 'end'
  return 'start'
}

function CodeBlock({ language, value }: { language: string; value: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // Ignore clipboard permission errors
    }
  }

  return (
    <div
      style={{
        borderRadius: '8px',
        border: '1px solid var(--theme-elevation-200, #e5e7eb)',
        background: 'var(--theme-bg, #fff)',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '4px 10px',
          background: 'var(--theme-elevation-100, #f3f4f6)',
          borderBottom: '1px solid var(--theme-elevation-200, #e5e7eb)',
          fontSize: '11px',
          color: 'var(--theme-elevation-500, #6b7280)',
        }}
      >
        <span style={{ fontFamily: MONO_FONT, textTransform: 'lowercase' }}>
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          style={{
            border: 'none',
            background: 'transparent',
            color: copied
              ? 'var(--theme-success-600, #16a34a)'
              : 'var(--theme-elevation-500, #6b7280)',
            fontSize: '11px',
            cursor: 'pointer',
            padding: '1px 4px',
          }}
        >
          {copied ? '✓ Copied' : 'Copy'}
        </button>
      </div>
      <pre
        style={{
          margin: 0,
          padding: '10px 12px',
          overflowX: 'auto',
          fontFamily: MONO_FONT,
          fontSize: '12px',
          lineHeight: 1.5,
          color: 'var(--theme-text, #111)',
        }}
      >
        <code>{value}</code>
      </pre>
    </div>
  )
}

function InlineList({ nodes }: { nodes: InlineNode[] }) {
  return (
    <>
      {nodes.map((node, idx) => (
        <InlineRenderer key={idx} node={node} />
      ))}
    </>
  )
}

function InlineRenderer({ node }: { node: InlineNode }) {
  switch (node.type) {
    case 'text':
      return <>{node.value}</>

    case 'break':
      return <br />

    case 'code':
      return (
        <code
          style={{
            fontFamily: MONO_FONT,
            fontSize: '0.87em',
            padding: '1px 5px',
            borderRadius: '4px',
            background: 'var(--theme-elevation-150, rgba(0, 0, 0, 0.06))',
            border: '1px solid var(--theme-elevation-200, rgba(0, 0, 0, 0.08))',
            color: 'var(--theme-text, #111)',
            wordBreak: 'break-word',
          }}
        >
          {node.value}
        </code>
      )

    case 'strong':
      return (
        <strong style={{ fontWeight: 600 }}>
          <InlineList nodes={node.children} />
        </strong>
      )

    case 'em':
      return (
        <em>
          <InlineList nodes={node.children} />
        </em>
      )

    case 'del':
      return (
        <del style={{ opacity: 0.75 }}>
          <InlineList nodes={node.children} />
        </del>
      )

    case 'link': {
      const isExternal = node.href.startsWith('http://') || node.href.startsWith('https://')
      return (
        <a
          href={node.href}
          target={isExternal ? '_blank' : undefined}
          rel={isExternal ? 'noopener noreferrer' : undefined}
          style={{
            color: 'var(--theme-success-600, #16a34a)',
            textDecoration: 'underline',
            textUnderlineOffset: '2px',
          }}
        >
          <InlineList nodes={node.children} />
        </a>
      )
    }
  }
}
