'use client'
import React, { useState } from 'react'
import type { Poll } from '../../hooks/useLivePolls'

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
}: LivePollsPanelProps) {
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
      className={className}
      style={{ color: '#e2e8f0', display: 'flex', flexDirection: 'column', gap: 14, ...style }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: 14,
          fontWeight: 700,
          color: '#94a3b8',
        }}
      >
        POLLS
        {isHost && (
          <button
            type="button"
            onClick={() => setShowCreate(!showCreate)}
            style={{
              padding: '4px 10px',
              fontSize: 12,
              backgroundColor: '#4f46e5',
              color: '#fff',
              border: 'none',
              borderRadius: 6,
              cursor: 'pointer',
            }}
          >
            + New Poll
          </button>
        )}
      </div>

      {/* Create form */}
      {isHost && showCreate && (
        <div
          style={{
            padding: 14,
            backgroundColor: 'rgba(255,255,255,0.04)',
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
            placeholder="Poll question…"
            style={{
              padding: '8px 10px',
              backgroundColor: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: 6,
              color: '#fff',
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
              placeholder={`Option ${i + 1}`}
              style={{
                padding: '7px 10px',
                backgroundColor: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: 6,
                color: '#fff',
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
                backgroundColor: 'rgba(255,255,255,0.06)',
                color: '#94a3b8',
                border: 'none',
                borderRadius: 6,
                cursor: 'pointer',
                fontSize: 12,
              }}
            >
              + Add Option
            </button>
            <button
              type="button"
              onClick={handleCreate}
              style={{
                flex: 2,
                padding: '7px',
                backgroundColor: '#4f46e5',
                color: '#fff',
                border: 'none',
                borderRadius: 6,
                cursor: 'pointer',
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              Launch Poll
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
            border: '1px solid rgba(79,70,229,0.3)',
            borderRadius: 10,
          }}
        >
          <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 12 }}>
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
                    backgroundColor: voted
                      ? 'rgba(79,70,229,0.4)'
                      : 'rgba(255,255,255,0.05)',
                    border: voted
                      ? '1px solid #4f46e5'
                      : '1px solid rgba(255,255,255,0.1)',
                    borderRadius: 8,
                    color: '#fff',
                    cursor: activePoll.isOpen && !activePoll.myVoteId ? 'pointer' : 'default',
                    textAlign: 'left',
                    overflow: 'hidden',
                  }}
                >
                  {/* Progress bar */}
                  <div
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
                    <span style={{ color: '#94a3b8', marginLeft: 8, fontSize: 12 }}>
                      {pct}%
                    </span>
                  </span>
                </button>
              )
            })}
          </div>

          {isHost && activePoll.isOpen && (
            <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
              <button
                type="button"
                onClick={() => onClosePoll(activePoll.id)}
                style={{
                  flex: 1,
                  padding: '7px',
                  backgroundColor: 'rgba(255,255,255,0.06)',
                  color: '#94a3b8',
                  border: 'none',
                  borderRadius: 6,
                  cursor: 'pointer',
                  fontSize: 12,
                }}
              >
                Close Poll
              </button>
              <button
                type="button"
                onClick={() => onPublishResults(activePoll.id)}
                style={{
                  flex: 1,
                  padding: '7px',
                  backgroundColor: '#0ea5e9',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 6,
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                Publish Results
              </button>
            </div>
          )}
        </div>
      )}

      {polls.length === 0 && !showCreate && (
        <p style={{ color: '#475569', fontSize: 13, textAlign: 'center' }}>
          No polls yet.
        </p>
      )}
    </div>
  )
}
