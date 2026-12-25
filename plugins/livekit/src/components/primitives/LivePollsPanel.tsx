'use client'
import React, { useState } from 'react'
import type { Poll } from '../../hooks/useLivePolls'
import { useLiveKitLocale } from '../i18n'
import type { LiveKitLocale } from '../i18n'
import { lkTheme } from '../theme'

export interface LivePollsPanelProps {
  activePoll: Poll | null
  polls: Poll[]
  isHost?: boolean
  onVote: (pollId: string, optionId: string) => void
  onCreatePoll: (question: string, options: string[]) => void
  onClosePoll: (pollId: string) => void
  onPublishResults: (pollId: string) => void
  className?: string
  style?: React.CSSProperties
  locale?: LiveKitLocale
}

export function LivePollsPanel({
  activePoll,
  polls,
  isHost = false,
  onVote,
  onCreatePoll,
  onClosePoll,
  onPublishResults,
  className,
  style,
  locale,
}: LivePollsPanelProps) {
  const { t, dir, locale: resolvedLocale } = useLiveKitLocale(locale)
  const isAr = resolvedLocale === 'ar'
  const [question, setQuestion] = useState('')
  const [options, setOptions] = useState(['', ''])
  const [showCreate, setShowCreate] = useState(false)

  const totalVotes = activePoll?.options.reduce((sum, o) => sum + o.votes, 0) ?? 0

  const handleCreate = () => {
    const validOptions = options.filter((o) => o.trim())
    if (!question.trim() || validOptions.length < 2) return
    onCreatePoll(question.trim(), validOptions)
    setQuestion('')
    setOptions(['', ''])
    setShowCreate(false)
  }

  return (
    <div
      dir={dir}
      className={className}
      style={{ color: lkTheme.text, display: 'flex', flexDirection: 'column', gap: 14, ...style }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: 14,
          fontWeight: 700,
          color: lkTheme.textMuted,
        }}
      >
        {t.polls.toUpperCase()}
        {isHost && (
          <button
            type="button"
            onClick={() => setShowCreate(!showCreate)}
            style={{
              padding: '4px 10px',
              fontSize: 12,
              backgroundColor: lkTheme.primary,
              color: lkTheme.primaryText,
              border: 'none',
              borderRadius: 6,
              cursor: 'pointer',
            }}
          >
            {isAr ? '+ استطلاع جديد' : '+ New Poll'}
          </button>
        )}
      </div>

      {/* Create form */}
      {isHost && showCreate && (
        <div
          style={{
            padding: 14,
            backgroundColor: lkTheme.surfaceSubtle,
            borderRadius: 10,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={isAr ? 'سؤال الاستطلاع…' : 'Poll question…'}
            aria-label={isAr ? 'سؤال الاستطلاع' : 'Poll question'}
            style={{
              padding: '8px 10px',
              backgroundColor: lkTheme.surfaceSubtle,
              border: `1px solid ${lkTheme.border}`,
              borderRadius: 6,
              color: lkTheme.text,
              fontSize: 13,
            }}
          />
          {options.map((opt, i) => (
            <input
              key={i}
              type="text"
              value={opt}
              onChange={(e) => {
                const next = [...options]
                next[i] = e.target.value
                setOptions(next)
              }}
              placeholder={isAr ? `خيار ${i + 1}` : `Option ${i + 1}`}
              aria-label={isAr ? `خيار ${i + 1}` : `Option ${i + 1}`}
              style={{
                padding: '7px 10px',
                backgroundColor: lkTheme.surfaceSubtle,
                border: `1px solid ${lkTheme.border}`,
                borderRadius: 6,
                color: lkTheme.text,
                fontSize: 13,
              }}
            />
          ))}
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              onClick={() => setOptions([...options, ''])}
              style={{
                flex: 1,
                padding: '7px',
                backgroundColor: lkTheme.surfaceSubtle,
                color: lkTheme.textMuted,
                border: 'none',
                borderRadius: 6,
                cursor: 'pointer',
                fontSize: 12,
              }}
            >
              {isAr ? '+ إضافة خيار' : '+ Add Option'}
            </button>
            <button
              type="button"
              onClick={handleCreate}
              style={{
                flex: 2,
                padding: '7px',
                backgroundColor: lkTheme.primary,
                color: lkTheme.primaryText,
                border: 'none',
                borderRadius: 6,
                cursor: 'pointer',
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              {isAr ? 'إطلاق الاستطلاع' : 'Launch Poll'}
            </button>
          </div>
        </div>
      )}

      {/* Active poll */}
      {activePoll && (
        <div
          style={{
            padding: 14,
            backgroundColor: 'rgba(79,70,229,0.12)',
            border: `1px solid ${lkTheme.border}`,
            borderRadius: 10,
          }}
        >
          <div style={{ fontSize: 14, fontWeight: 700, marginBlockEnd: 12 }}>
            {activePoll.question}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {activePoll.options.map((opt) => {
              const pct = totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0
              const voted = activePoll.myVoteId === opt.id
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={!activePoll.isOpen || !!activePoll.myVoteId}
                  onClick={() => onVote(activePoll.id, opt.id)}
                  style={{
                    position: 'relative',
                    padding: '8px 12px',
                    backgroundColor: voted ? 'rgba(79,70,229,0.4)' : lkTheme.surfaceSubtle,
                    border: voted ? `1px solid ${lkTheme.primary}` : `1px solid ${lkTheme.border}`,
                    borderRadius: 8,
                    color: lkTheme.text,
                    cursor: activePoll.isOpen && !activePoll.myVoteId ? 'pointer' : 'default',
                    textAlign: 'start',
                    overflow: 'hidden',
                  }}
                >
                  {/* Progress bar */}
                  <div
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      inset: 0,
                      backgroundColor: 'rgba(79,70,229,0.15)',
                      width: `${pct}%`,
                      transition: 'width 0.4s ease',
                    }}
                  />
                  <span style={{ position: 'relative', fontSize: 13 }}>
                    {opt.text}
                    <span style={{ color: lkTheme.textMuted, marginInlineStart: 8, fontSize: 12 }}>
                      {pct}%
                    </span>
                  </span>
                </button>
              )
            })}
          </div>

          {isHost && activePoll.isOpen && (
            <div style={{ display: 'flex', gap: 6, marginBlockStart: 10 }}>
              <button
                type="button"
                onClick={() => onClosePoll(activePoll.id)}
                style={{
                  flex: 1,
                  padding: '7px',
                  backgroundColor: lkTheme.surfaceSubtle,
                  color: lkTheme.textMuted,
                  border: 'none',
                  borderRadius: 6,
                  cursor: 'pointer',
                  fontSize: 12,
                }}
              >
                {isAr ? 'إغلاق الاستطلاع' : 'Close Poll'}
              </button>
              <button
                type="button"
                onClick={() => onPublishResults(activePoll.id)}
                style={{
                  flex: 1,
                  padding: '7px',
                  backgroundColor: lkTheme.primary,
                  color: lkTheme.primaryText,
                  border: 'none',
                  borderRadius: 6,
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                {isAr ? 'نشر النتائج' : 'Publish Results'}
              </button>
            </div>
          )}
        </div>
      )}

      {polls.length === 0 && !showCreate && (
        <p style={{ color: lkTheme.textMuted, fontSize: 13, textAlign: 'center' }}>
          {isAr ? 'لا توجد استطلاعات بعد.' : 'No polls yet.'}
        </p>
      )}
    </div>
  )
}
