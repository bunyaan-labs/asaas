'use client'

import type { ExecutionMode } from '../../trust/types'

export interface ApprovalBarProps {
  allowedModes: ExecutionMode[]
  value: ExecutionMode
  onChange: (mode: ExecutionMode) => void
  scheduledFor: string | null
  onSchedule: (dt: string | null) => void
  defaultMode: ExecutionMode
  disabled?: boolean
}

const MODE_LABELS: Record<ExecutionMode, string> = {
  live: 'Apply now',
  draft: 'Save as draft',
  staged: 'Review later',
}

export function ApprovalBar({
  allowedModes,
  value,
  onChange,
  scheduledFor,
  onSchedule,
  defaultMode,
  disabled,
}: ApprovalBarProps) {
  const modes: ExecutionMode[] = ['live', 'draft', 'staged']

  return (
    <div
      className="ai-approval-bar"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
      }}
    >
      <div
        className="ai-approval-bar__modes"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '6px',
        }}
      >
        {modes.map((mode) => {
          const isAllowed = allowedModes.includes(mode)
          const isActive = value === mode
          const isDefault = mode === defaultMode
          return (
            <button
              key={mode}
              type="button"
              className={[
                'ai-approval-btn',
                isActive ? 'ai-approval-btn--active' : '',
                isDefault ? 'ai-approval-btn--default' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              disabled={disabled || !isAllowed}
              onClick={() => onChange(mode)}
              style={{
                padding: '6px 12px',
                borderRadius: '6px',
                fontSize: '12.5px',
                fontWeight: isActive ? 600 : 500,
                cursor: disabled || !isAllowed ? 'not-allowed' : 'pointer',
                opacity: !isAllowed ? 0.4 : 1,
                border: isActive
                  ? '1px solid var(--theme-success-500, #16a34a)'
                  : '1px solid var(--theme-elevation-200, #e5e7eb)',
                background: isActive
                  ? 'var(--theme-success-50, #f0fdf4)'
                  : 'var(--theme-bg, #fff)',
                color: isActive
                  ? 'var(--theme-success-700, #15803d)'
                  : 'var(--theme-text, #111)',
              }}
            >
              {MODE_LABELS[mode]}
            </button>
          )
        })}
      </div>
      {/* Scheduling input — shown when 'live' mode is selected */}
      {value === 'live' && (
        <div
          className="ai-approval-bar__schedule"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            flexWrap: 'wrap',
            fontSize: '12px',
            color: 'var(--theme-elevation-600, #4b5563)',
          }}
        >
          <label htmlFor="ai-schedule-dt" style={{ fontWeight: 500 }}>
            Schedule for (optional):
          </label>
          <input
            id="ai-schedule-dt"
            type="datetime-local"
            value={scheduledFor ?? ''}
            onChange={(e) => onSchedule(e.target.value || null)}
            disabled={disabled}
            style={{
              padding: '4px 8px',
              borderRadius: '6px',
              border: '1px solid var(--theme-elevation-200, #e5e7eb)',
              background: 'var(--theme-input-bg, #fff)',
              color: 'var(--theme-text, #111)',
              fontSize: '12px',
            }}
          />
        </div>
      )}
    </div>
  )
}
