'use client'
import React, { useState } from 'react'
import type { QnAQuestion } from '../../hooks/useLiveQnA'

export interface LiveQnAPanelProps {
  questions: QnAQuestion[]
  isHost?: boolean
  onSubmitQuestion: (text: string) => void
  onUpvote: (id: string) => void
  onMarkAnswered: (id: string) => void
  onPin: (id: string) => void
  onDismiss: (id: string) => void
  className?: string
  style?: React.CSSProperties
}

export function LiveQnAPanel({
  questions,
  isHost = false,
  onSubmitQuestion,
  onUpvote,
  onMarkAnswered,
  onPin,
  onDismiss,
  className,
  style,
}: LiveQnAPanelProps) {
  const [input, setInput] = useState('')

  const sorted = [...questions].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1
    return b.upvotes - a.upvotes
  })

  return (
    <div
      className={className}
      style={{ color: '#e2e8f0', display: 'flex', flexDirection: 'column', gap: 14, ...style }}
    >
      <div style={{ fontSize: 14, fontWeight: 700, color: '#94a3b8' }}>
        Q&amp;A
        {questions.length > 0 && (
          <span style={{ marginLeft: 6, color: '#475569', fontSize: 11 }}>
            ({questions.length})
          </span>
        )}
      </div>

      {/* Ask a question */}
      <div style={{ display: 'flex', gap: 6 }}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && input.trim()) {
              onSubmitQuestion(input.trim())
              setInput('')
            }
          }}
          placeholder="Ask a question…"
          style={{
            flex: 1,
            padding: '8px 12px',
            backgroundColor: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: 8,
            color: '#fff',
            fontSize: 13,
          }}
        />
        <button
          type="button"
          disabled={!input.trim()}
          onClick={() => { onSubmitQuestion(input.trim()); setInput('') }}
          style={{
            padding: '8px 14px',
            backgroundColor: '#4f46e5',
            color: '#fff',
            border: 'none',
            borderRadius: 8,
            cursor: 'pointer',
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          Ask
        </button>
      </div>

      {/* Questions list */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, overflowY: 'auto', maxHeight: 400 }}>
        {sorted.map((q) => (
          <div
            key={q.id}
            style={{
              padding: '10px 12px',
              backgroundColor: q.isPinned
                ? 'rgba(245,158,11,0.1)'
                : q.isAnswered
                  ? 'rgba(34,197,94,0.07)'
                  : 'rgba(255,255,255,0.04)',
              border: q.isPinned
                ? '1px solid rgba(245,158,11,0.3)'
                : '1px solid rgba(255,255,255,0.06)',
              borderRadius: 10,
              opacity: q.isAnswered ? 0.6 : 1,
            }}
          >
            {q.isPinned && (
              <div style={{ fontSize: 10, color: '#fbbf24', fontWeight: 700, marginBottom: 4 }}>
                📌 PINNED
              </div>
            )}
            <div style={{ fontSize: 13, color: '#e2e8f0', marginBottom: 8 }}>{q.text}</div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span style={{ fontSize: 11, color: '#64748b' }}>
                {q.askedByName}
                {q.isAnswered && (
                  <span style={{ color: '#22c55e', marginLeft: 6 }}>✓ Answered</span>
                )}
              </span>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={() => onUpvote(q.id)}
                  disabled={q.hasUpvoted}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 3,
                    padding: '2px 8px',
                    backgroundColor: q.hasUpvoted
                      ? 'rgba(79,70,229,0.3)'
                      : 'rgba(255,255,255,0.06)',
                    color: q.hasUpvoted ? '#a5b4fc' : '#94a3b8',
                    border: 'none',
                    borderRadius: 20,
                    cursor: q.hasUpvoted ? 'default' : 'pointer',
                    fontSize: 12,
                  }}
                >
                  ▲ {q.upvotes}
                </button>
                {isHost && !q.isAnswered && (
                  <button
                    type="button"
                    onClick={() => onMarkAnswered(q.id)}
                    style={{
                      padding: '2px 7px',
                      fontSize: 11,
                      backgroundColor: 'rgba(34,197,94,0.15)',
                      color: '#4ade80',
                      border: 'none',
                      borderRadius: 4,
                      cursor: 'pointer',
                    }}
                  >
                    Mark answered
                  </button>
                )}
                {isHost && (
                  <>
                    <button
                      type="button"
                      onClick={() => onPin(q.id)}
                      style={{
                        padding: '2px 7px',
                        fontSize: 11,
                        backgroundColor: q.isPinned
                          ? 'rgba(245,158,11,0.2)'
                          : 'rgba(255,255,255,0.05)',
                        color: q.isPinned ? '#fbbf24' : '#64748b',
                        border: 'none',
                        borderRadius: 4,
                        cursor: 'pointer',
                      }}
                    >
                      📌
                    </button>
                    <button
                      type="button"
                      onClick={() => onDismiss(q.id)}
                      style={{
                        padding: '2px 6px',
                        fontSize: 11,
                        backgroundColor: 'rgba(239,68,68,0.1)',
                        color: '#f87171',
                        border: 'none',
                        borderRadius: 4,
                        cursor: 'pointer',
                      }}
                    >
                      ✕
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        ))}
        {sorted.length === 0 && (
          <p style={{ color: '#475569', fontSize: 13, textAlign: 'center' }}>
            No questions yet — be the first to ask!
          </p>
        )}
      </div>
    </div>
  )
}
