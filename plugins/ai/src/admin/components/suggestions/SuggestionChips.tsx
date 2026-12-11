'use client'

import { useCallback, useMemo } from 'react'
import { useRouter } from 'next/navigation'

// ---------------------------------------------------------------------------
// Types for suggested actions (from core_suggestActions tool)
// ---------------------------------------------------------------------------

export interface SuggestedAction {
  kind: 'prompt' | 'navigate' | 'openProposal'
  label: string
  prompt?: string
  href?: string
  proposalId?: string
}

export interface SuggestionChipsProps {
  /** Actions from the core_suggestActions tool output (1-4 items) */
  actions: SuggestedAction[]
  /** Callback to send a prompt to the chat */
  onSendPrompt: (prompt: string) => void
  /** Callback when a proposal should be opened */
  onOpenProposal?: (proposalId: string) => void
  /** Whether chips are disabled (e.g., during streaming) */
  disabled?: boolean
}

/**
 * Renders follow-up suggestion chips under the latest assistant message.
 *
 * Shows 1-4 chips from core_suggestActions output. Each chip is a button:
 * - prompt chip: calls sendMessage(prompt) from chat context
 * - navigate chip: navigates to href
 * - openProposal chip: opens the proposal panel/modal
 *
 * Only visible under the LATEST assistant message — older chips are hidden.
 */
export function SuggestionChips({
  actions,
  onSendPrompt,
  onOpenProposal,
  disabled = false,
}: SuggestionChipsProps) {
  const router = useRouter()

  // Filter to max 4 actions
  const visibleActions = useMemo(() => actions.slice(0, 4), [actions])

  const handleClick = useCallback(
    (action: SuggestedAction) => {
      if (disabled) return

      switch (action.kind) {
        case 'prompt':
          if (action.prompt) {
            onSendPrompt(action.prompt)
          }
          break
        case 'navigate':
          if (action.href) {
            router.push(action.href)
          }
          break
        case 'openProposal':
          if (action.proposalId && onOpenProposal) {
            onOpenProposal(action.proposalId)
          }
          break
      }
    },
    [disabled, onSendPrompt, onOpenProposal, router],
  )

  if (visibleActions.length === 0) {
    return null
  }

  return (
    <div className="ai-suggestion-chips">
      {visibleActions.map((action, index) => (
        <button
          key={`${action.kind}-${index}`}
          type="button"
          className={`ai-suggestion-chip ai-suggestion-chip--${action.kind}`}
          onClick={() => handleClick(action)}
          disabled={disabled}
          title={action.kind === 'prompt' ? action.prompt : action.href}
        >
          <ChipIcon kind={action.kind} />
          <span className="ai-suggestion-chip__label">{action.label}</span>
        </button>
      ))}

      <style jsx>{`
        .ai-suggestion-chips {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin-top: 12px;
          padding: 0 4px;
        }

        .ai-suggestion-chip {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 6px 12px;
          font-size: 13px;
          font-weight: 500;
          line-height: 1.4;
          color: var(--theme-elevation-800);
          background: var(--theme-elevation-50);
          border: 1px solid var(--theme-elevation-150);
          border-radius: 16px;
          cursor: pointer;
          transition: all 0.15s ease;
          max-width: 220px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .ai-suggestion-chip:hover:not(:disabled) {
          background: var(--theme-elevation-100);
          border-color: var(--theme-elevation-250);
          transform: translateY(-1px);
        }

        .ai-suggestion-chip:active:not(:disabled) {
          transform: translateY(0);
        }

        .ai-suggestion-chip:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .ai-suggestion-chip--prompt {
          background: color-mix(in srgb, var(--theme-success-500) 10%, transparent);
          border-color: color-mix(in srgb, var(--theme-success-500) 30%, transparent);
        }

        .ai-suggestion-chip--prompt:hover:not(:disabled) {
          background: color-mix(in srgb, var(--theme-success-500) 15%, transparent);
          border-color: color-mix(in srgb, var(--theme-success-500) 40%, transparent);
        }

        .ai-suggestion-chip--navigate {
          background: color-mix(in srgb, var(--theme-text) 5%, transparent);
          border-color: color-mix(in srgb, var(--theme-text) 15%, transparent);
        }

        .ai-suggestion-chip--navigate:hover:not(:disabled) {
          background: color-mix(in srgb, var(--theme-text) 10%, transparent);
          border-color: color-mix(in srgb, var(--theme-text) 25%, transparent);
        }

        .ai-suggestion-chip--openProposal {
          background: color-mix(in srgb, var(--theme-warning-500) 10%, transparent);
          border-color: color-mix(in srgb, var(--theme-warning-500) 30%, transparent);
        }

        .ai-suggestion-chip--openProposal:hover:not(:disabled) {
          background: color-mix(in srgb, var(--theme-warning-500) 15%, transparent);
          border-color: color-mix(in srgb, var(--theme-warning-500) 40%, transparent);
        }

        .ai-suggestion-chip__label {
          overflow: hidden;
          text-overflow: ellipsis;
        }
      `}</style>
    </div>
  )
}

// ---------------------------------------------------------------------------
// ChipIcon — small icon for each chip type
// ---------------------------------------------------------------------------

function ChipIcon({ kind }: { kind: SuggestedAction['kind'] }) {
  switch (kind) {
    case 'prompt':
      return (
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      )
    case 'navigate':
      return (
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
          <polyline points="15 3 21 3 21 9" />
          <line x1="10" y1="14" x2="21" y2="3" />
        </svg>
      )
    case 'openProposal':
      return (
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
        </svg>
      )
  }
}

export default SuggestionChips
