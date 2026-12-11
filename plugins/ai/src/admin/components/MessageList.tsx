'use client'

import type { UIMessage } from 'ai'
import { MarkdownContent } from './MarkdownContent'
import { extractToolPart, formatToolLabel } from './messageParts'

interface MessageListProps {
  messages: UIMessage[]
}

export function MessageList({ messages }: MessageListProps) {
  return (
    <div className="ai-msg-list">
      {messages.map((message) => {
        const isUser = message.role === 'user'
        return (
          <div key={message.id} className={`ai-msg ai-msg--${message.role}`}>
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {(message.parts as any[]).map((part: any, i: number) => {
              if (part.type === 'text' && typeof part.text === 'string') {
                return isUser ? (
                  <p key={i} style={{ whiteSpace: 'pre-wrap' }}>
                    {part.text}
                  </p>
                ) : (
                  <MarkdownContent key={i} content={part.text} />
                )
              }
              const tool = extractToolPart(part)
              if (tool) {
                return (
                  <details key={i}>
                    <summary>{formatToolLabel(tool.toolName)}</summary>
                    <pre>{JSON.stringify(part, null, 2)}</pre>
                  </details>
                )
              }
              return null
            })}
          </div>
        )
      })}
    </div>
  )
}
