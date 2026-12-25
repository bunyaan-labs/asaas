'use client'
import React, { useState } from 'react'
import type { QnAQuestion } from '../../hooks/useLiveQnA'
import { useLiveKitLocale } from '../i18n'
import type { LiveKitLocale } from '../i18n'
import { lkTheme } from '../theme'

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
  locale?: LiveKitLocale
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
  locale,
}: LiveQnAPanelProps) {
  const { t, dir, locale: resolvedLocale } = useLiveKitLocale(locale)
  const isAr = resolvedLocale === 'ar'
  const [input, setInput] = useState('')

  const sorted = [...questions].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1
    return b.upvotes - a.upvotes
  })

  return (
    <div
      dir={dir}
      className={className}
      style={{ color: lkTheme.text, display: 'flex', flexDirection: 'column', gap: 14, ...style }}
    >
      <div style={{ fontSize: 14, fontWeight: 700, color: lkTheme.textMuted }}>
        {t.qna}
        {questions.length > 0 && (
          <span style={{ marginInlineStart: 6, color: lkTheme.textMuted, fontSize: 11 }}>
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
          aria-label={isAr ? 'اطرح سؤالاً' : 'Ask a question'}
          placeholder={isAr ? 'اطرح سؤالاً…' : 'Ask a question…'}
          style={{
            flex: 1,
            padding: '8px 12px',
            backgroundColor: lkTheme.surfaceSubtle,
            border: `1px solid ${lkTheme.border}`,
            borderRadius: 8,
            color: lkTheme.text,
            fontSize: 13,
          }}
        />
        <button
          type="button"
          disabled={!input.trim()}
          onClick={() => { onSubmitQuestion(input.trim()); setInput('') }}
          style={{
            padding: '8px 14px',
            backgroundColor: lkTheme.primary,
            color: lkTheme.primaryText,
            border: 'none',
            borderRadius: 8,
            cursor: 'pointer',
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          {isAr ? 'اسأل' : 'Ask'}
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
                  : lkTheme.surfaceSubtle,
              border: q.isPinned
                ? '1px solid rgba(245,158,11,0.3)'
                : `1px solid ${lkTheme.border}`,
              borderRadius: 10,
              opacity: q.isAnswered ? 0.6 : 1,
            }}
          >
            {q.isPinned && (
              <div style={{ fontSize: 10, color: '#fbbf24', fontWeight: 700, marginBlockEnd: 4 }}>
                {isAr ? '📌 مثبّت' : '📌 PINNED'}
              </div>
            )}
            <div style={{ fontSize: 13, color: lkTheme.text, marginBlockEnd: 8 }}>{q.text}</div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span style={{ fontSize: 11, color: lkTheme.textMuted }}>
                {q.askedByName}
                {q.isAnswered && (
                  <span style={{ color: lkTheme.success, marginInlineStart: 6 }}>
                    {isAr ? '✓ تمت الإجابة' : '✓ Answered'}
                  </span>
                )}
              </span>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <button
                  type="button"
                  aria-label={isAr ? `تصويت (${q.upvotes})` : `Upvote (${q.upvotes})`}
                  onClick={() => onUpvote(q.id)}
                  disabled={q.hasUpvoted}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 3,
                    padding: '2px 8px',
                    backgroundColor: q.hasUpvoted
                      ? 'rgba(79,70,229,0.3)'
                      : lkTheme.surfaceSubtle,
                    color: q.hasUpvoted ? '#a5b4fc' : lkTheme.textMuted,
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
                    {isAr ? 'تحديد كمُجاب' : 'Mark answered'}
                  </button>
                )}
                {isHost && (
                  <>
                    <button
                      type="button"
                      aria-label={isAr ? 'تثبيت السؤال' : 'Pin question'}
                      onClick={() => onPin(q.id)}
                      style={{
                        padding: '2px 7px',
                        fontSize: 11,
                        backgroundColor: q.isPinned
                          ? 'rgba(245,158,11,0.2)'
                          : lkTheme.surfaceSubtle,
                        color: q.isPinned ? '#fbbf24' : lkTheme.textMuted,
                        border: 'none',
                        borderRadius: 4,
                        cursor: 'pointer',
                      }}
                    >
                      📌
                    </button>
                    <button
                      type="button"
                      aria-label={isAr ? 'حذف السؤال' : 'Dismiss question'}
                      onClick={() => onDismiss(q.id)}
                      style={{
                        padding: '2px 6px',
                        fontSize: 11,
                        backgroundColor: 'rgba(239,68,68,0.1)',
                        color: lkTheme.danger,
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
          <p style={{ color: lkTheme.textMuted, fontSize: 13, textAlign: 'center' }}>
            {isAr ? 'لا توجد أسئلة بعد — كن أول من يسأل!' : 'No questions yet — be the first to ask!'}
          </p>
        )}
      </div>
    </div>
  )
}
