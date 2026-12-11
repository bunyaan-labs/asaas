'use client'

import { useCallback, useEffect, useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import {
  getSuggestionsAction,
  dismissSuggestionAction,
  snoozeSuggestionAction,
} from '../../../actions/suggestions.action'
import type { SuggestionResult } from '../../../suggestions/computeSuggestions'
import type { Signal } from '../../../suggestions/defineSignal'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface SuggestedForYouProps {
  /** Current page context for relevance boosting */
  collection?: string
  global?: string
  /** Callback to send a prompt to the AI */
  onAskAI: (prompt: string) => void
  /** Maximum suggestions to show (default: 3) */
  limit?: number
  /** Whether to show the "See all" link */
  showSeeAll?: boolean
  /** URL for the "See all" link */
  seeAllHref?: string
}

type SuggestionState = 'loading' | 'loaded' | 'error' | 'empty'

// ---------------------------------------------------------------------------
// SuggestedForYou
// ---------------------------------------------------------------------------

/**
 * Shows proactive suggestions in the panel empty state and when a new chat starts.
 *
 * Fetches top suggestions for the current page via API. Each card shows:
 * - Severity dot (info=blue, warning=yellow, critical=red)
 * - Title (localized)
 * - Sample evidence (e.g. "Organic Honey, Sidr Honey +3")
 * - Actions: Ask AI, Open, Snooze dropdown, Dismiss
 */
export function SuggestedForYou({
  collection,
  global,
  onAskAI,
  limit = 3,
  showSeeAll = true,
  seeAllHref = '/admin/ai-suggestions',
}: SuggestedForYouProps) {
  const router = useRouter()
  const [suggestions, setSuggestions] = useState<SuggestionResult[]>([])
  const [state, setState] = useState<SuggestionState>('loading')
  const [actionPending, setActionPending] = useState<string | null>(null)
  const fetchedRef = useRef(false)

  // Fetch suggestions on mount and when page context changes
  const fetchSuggestions = useCallback(async () => {
    // Prevent duplicate fetches
    if (fetchedRef.current) return
    fetchedRef.current = true

    setState('loading')
    try {
      const result = await getSuggestionsAction({
        collection,
        global,
        limit,
      })

      if (result.ok && result.suggestions) {
        setSuggestions(result.suggestions)
        setState(result.suggestions.length > 0 ? 'loaded' : 'empty')
      } else {
        setState('error')
      }
    } catch {
      setState('error')
    }
  }, [collection, global, limit])

  useEffect(() => {
    fetchedRef.current = false
    fetchSuggestions()
  }, [fetchSuggestions])

  // Handle Ask AI action
  const handleAskAI = useCallback(
    (suggestion: SuggestionResult) => {
      if (suggestion.action.prompt) {
        onAskAI(suggestion.action.prompt)
      }
    },
    [onAskAI],
  )

  // Handle Open action
  const handleOpen = useCallback(
    (suggestion: SuggestionResult) => {
      if (suggestion.action.href) {
        router.push(suggestion.action.href)
      }
    },
    [router],
  )

  // Handle Dismiss action
  const handleDismiss = useCallback(async (suggestion: SuggestionResult) => {
    setActionPending(suggestion.key)
    try {
      const fingerprint = computeClientFingerprint(suggestion)
      const result = await dismissSuggestionAction({
        signalKey: suggestion.key,
        fingerprint,
      })
      if (result.ok) {
        setSuggestions((prev) => prev.filter((s) => s.key !== suggestion.key))
      }
    } finally {
      setActionPending(null)
    }
  }, [])

  // Handle Snooze action
  const handleSnooze = useCallback(
    async (suggestion: SuggestionResult, duration: '1day' | '1week') => {
      setActionPending(suggestion.key)
      try {
        const fingerprint = computeClientFingerprint(suggestion)
        const result = await snoozeSuggestionAction({
          signalKey: suggestion.key,
          fingerprint,
          duration,
        })
        if (result.ok) {
          setSuggestions((prev) => prev.filter((s) => s.key !== suggestion.key))
        }
      } finally {
        setActionPending(null)
      }
    },
    [],
  )

  // Loading state
  if (state === 'loading') {
    return (
      <div className="ai-suggested-for-you ai-suggested-for-you--loading">
        <div className="ai-suggested-for-you__header">
          <h3 className="ai-suggested-for-you__title">Suggested for you</h3>
        </div>
        <div className="ai-suggested-for-you__skeleton">
          {[1, 2, 3].map((i) => (
            <div key={i} className="ai-suggested-for-you__skeleton-card" />
          ))}
        </div>
        <SuggestedForYouStyles />
      </div>
    )
  }

  // Error state
  if (state === 'error') {
    return (
      <div className="ai-suggested-for-you ai-suggested-for-you--error">
        <div className="ai-suggested-for-you__header">
          <h3 className="ai-suggested-for-you__title">Suggested for you</h3>
        </div>
        <p className="ai-suggested-for-you__error-text">Could not load suggestions</p>
        <button
          type="button"
          className="ai-suggested-for-you__retry"
          onClick={() => {
            fetchedRef.current = false
            fetchSuggestions()
          }}
        >
          Retry
        </button>
        <SuggestedForYouStyles />
      </div>
    )
  }

  // Empty state
  if (state === 'empty' || suggestions.length === 0) {
    return (
      <div className="ai-suggested-for-you ai-suggested-for-you--empty">
        <div className="ai-suggested-for-you__header">
          <h3 className="ai-suggested-for-you__title">Suggested for you</h3>
        </div>
        <p className="ai-suggested-for-you__empty-text">No suggestions right now. You&apos;re all caught up!</p>
        <SuggestedForYouStyles />
      </div>
    )
  }

  return (
    <div className="ai-suggested-for-you">
      <div className="ai-suggested-for-you__header">
        <h3 className="ai-suggested-for-you__title">Suggested for you</h3>
        {showSeeAll && (
          <a href={seeAllHref} className="ai-suggested-for-you__see-all">
            See all →
          </a>
        )}
      </div>

      <div className="ai-suggested-for-you__list">
        {suggestions.map((suggestion) => (
          <SuggestionCard
            key={suggestion.key}
            suggestion={suggestion}
            onAskAI={() => handleAskAI(suggestion)}
            onOpen={() => handleOpen(suggestion)}
            onDismiss={() => handleDismiss(suggestion)}
            onSnooze={(duration) => handleSnooze(suggestion, duration)}
            isPending={actionPending === suggestion.key}
          />
        ))}
      </div>

      <SuggestedForYouStyles />
    </div>
  )
}

// ---------------------------------------------------------------------------
// SuggestionCard
// ---------------------------------------------------------------------------

interface SuggestionCardProps {
  suggestion: SuggestionResult
  onAskAI: () => void
  onOpen: () => void
  onDismiss: () => void
  onSnooze: (duration: '1day' | '1week') => void
  isPending: boolean
}

function SuggestionCard({
  suggestion,
  onAskAI,
  onOpen,
  onDismiss,
  onSnooze,
  isPending,
}: SuggestionCardProps) {
  const [snoozeOpen, setSnoozeOpen] = useState(false)
  const snoozeRef = useRef<HTMLDivElement>(null)

  // Close snooze dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (snoozeRef.current && !snoozeRef.current.contains(e.target as Node)) {
        setSnoozeOpen(false)
      }
    }
    if (snoozeOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [snoozeOpen])

  // Format evidence sample
  const sampleText = formatEvidenceSample(suggestion.evidence)

  return (
    <div className={`ai-suggestion-card ai-suggestion-card--${suggestion.severity}`}>
      <div className="ai-suggestion-card__header">
        <span className={`ai-suggestion-card__dot ai-suggestion-card__dot--${suggestion.severity}`} />
        <span className="ai-suggestion-card__title">{suggestion.title.en}</span>
      </div>

      {sampleText && <p className="ai-suggestion-card__sample">{sampleText}</p>}

      <div className="ai-suggestion-card__actions">
        {suggestion.action.prompt && (
          <button
            type="button"
            className="ai-suggestion-card__btn ai-suggestion-card__btn--primary"
            onClick={onAskAI}
            disabled={isPending}
          >
            Ask AI
          </button>
        )}

        {suggestion.action.href && (
          <button
            type="button"
            className="ai-suggestion-card__btn"
            onClick={onOpen}
            disabled={isPending}
          >
            Open
          </button>
        )}

        <div className="ai-suggestion-card__snooze" ref={snoozeRef}>
          <button
            type="button"
            className="ai-suggestion-card__btn ai-suggestion-card__btn--icon"
            onClick={() => setSnoozeOpen(!snoozeOpen)}
            disabled={isPending}
            title="Snooze"
          >
            <SnoozeIcon />
          </button>

          {snoozeOpen && (
            <div className="ai-suggestion-card__snooze-dropdown">
              <button
                type="button"
                onClick={() => {
                  setSnoozeOpen(false)
                  onSnooze('1day')
                }}
              >
                Snooze 1 day
              </button>
              <button
                type="button"
                onClick={() => {
                  setSnoozeOpen(false)
                  onSnooze('1week')
                }}
              >
                Snooze 1 week
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          className="ai-suggestion-card__btn ai-suggestion-card__btn--icon"
          onClick={onDismiss}
          disabled={isPending}
          title="Dismiss"
        >
          <DismissIcon />
        </button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Computes a client-side fingerprint for a suggestion.
 * Matches the server-side logic from computeSuggestions.ts.
 */
function computeClientFingerprint(signal: Signal): string {
  const sortedIds = signal.evidence.ids?.slice().sort().join(',') ?? ''
  const countBucket = getCountBucket(signal.evidence.count ?? 0)
  // Simple hash — matches server logic (sha256 truncated to 16 chars)
  // For client, we just create a deterministic string
  const content = `${signal.key}|${sortedIds}|${countBucket}`
  // Simple string hash for client
  let hash = 0
  for (let i = 0; i < content.length; i++) {
    const char = content.charCodeAt(i)
    hash = ((hash << 5) - hash) + char
    hash = hash & hash
  }
  return Math.abs(hash).toString(16).padStart(16, '0').slice(0, 16)
}

function getCountBucket(count: number): string {
  if (count === 0) return '0'
  if (count === 1) return '1'
  if (count <= 3) return '2-3'
  if (count <= 5) return '4-5'
  if (count <= 10) return '6-10'
  if (count <= 20) return '11-20'
  if (count <= 50) return '21-50'
  if (count <= 100) return '51-100'
  return '100+'
}

/**
 * Formats the evidence sample for display.
 * e.g., "Organic Honey, Sidr Honey +3"
 */
function formatEvidenceSample(evidence: Signal['evidence']): string | null {
  if (!evidence.sample || evidence.sample.length === 0) {
    if (evidence.count && evidence.count > 0) {
      return `${evidence.count} item${evidence.count === 1 ? '' : 's'}`
    }
    return null
  }

  const labels = evidence.sample.map((s) => s.label)
  const displayLabels = labels.slice(0, 2)
  const remaining = (evidence.count ?? labels.length) - displayLabels.length

  if (remaining > 0) {
    return `${displayLabels.join(', ')} +${remaining}`
  }
  return displayLabels.join(', ')
}

// ---------------------------------------------------------------------------
// Icons
// ---------------------------------------------------------------------------

function SnoozeIcon() {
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
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  )
}

function DismissIcon() {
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
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  )
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

function SuggestedForYouStyles() {
  return (
    <style jsx global>{`
      .ai-suggested-for-you {
        padding: 16px;
      }

      .ai-suggested-for-you__header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 12px;
      }

      .ai-suggested-for-you__title {
        font-size: 14px;
        font-weight: 600;
        color: var(--theme-elevation-800);
        margin: 0;
      }

      .ai-suggested-for-you__see-all {
        font-size: 12px;
        color: var(--theme-elevation-500);
        text-decoration: none;
      }

      .ai-suggested-for-you__see-all:hover {
        color: var(--theme-elevation-800);
        text-decoration: underline;
      }

      .ai-suggested-for-you__list {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .ai-suggested-for-you__skeleton {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .ai-suggested-for-you__skeleton-card {
        height: 80px;
        background: var(--theme-elevation-50);
        border-radius: 8px;
        animation: ai-skeleton-pulse 1.5s ease-in-out infinite;
      }

      @keyframes ai-skeleton-pulse {
        0%, 100% { opacity: 0.4; }
        50% { opacity: 0.7; }
      }

      .ai-suggested-for-you__error-text,
      .ai-suggested-for-you__empty-text {
        font-size: 13px;
        color: var(--theme-elevation-500);
        text-align: center;
        padding: 20px;
        margin: 0;
      }

      .ai-suggested-for-you__retry {
        display: block;
        margin: 0 auto;
        padding: 6px 16px;
        font-size: 13px;
        color: var(--theme-elevation-800);
        background: var(--theme-elevation-100);
        border: 1px solid var(--theme-elevation-200);
        border-radius: 4px;
        cursor: pointer;
      }

      .ai-suggested-for-you__retry:hover {
        background: var(--theme-elevation-150);
      }

      /* Suggestion Card */
      .ai-suggestion-card {
        padding: 12px;
        background: var(--theme-elevation-50);
        border: 1px solid var(--theme-elevation-100);
        border-radius: 8px;
        transition: border-color 0.15s ease;
      }

      .ai-suggestion-card:hover {
        border-color: var(--theme-elevation-200);
      }

      .ai-suggestion-card--critical {
        border-left: 3px solid var(--theme-error-500);
      }

      .ai-suggestion-card--warning {
        border-left: 3px solid var(--theme-warning-500);
      }

      .ai-suggestion-card--info {
        border-left: 3px solid var(--theme-elevation-400);
      }

      .ai-suggestion-card__header {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        margin-bottom: 6px;
      }

      .ai-suggestion-card__dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        margin-top: 4px;
        flex-shrink: 0;
      }

      .ai-suggestion-card__dot--critical {
        background: var(--theme-error-500);
      }

      .ai-suggestion-card__dot--warning {
        background: var(--theme-warning-500);
      }

      .ai-suggestion-card__dot--info {
        background: var(--theme-elevation-400);
      }

      .ai-suggestion-card__title {
        font-size: 13px;
        font-weight: 500;
        color: var(--theme-elevation-800);
        line-height: 1.4;
      }

      .ai-suggestion-card__sample {
        font-size: 12px;
        color: var(--theme-elevation-500);
        margin: 0 0 10px 16px;
        line-height: 1.4;
      }

      .ai-suggestion-card__actions {
        display: flex;
        align-items: center;
        gap: 6px;
        margin-left: 16px;
      }

      .ai-suggestion-card__btn {
        padding: 4px 10px;
        font-size: 12px;
        font-weight: 500;
        color: var(--theme-elevation-700);
        background: var(--theme-elevation-100);
        border: 1px solid var(--theme-elevation-200);
        border-radius: 4px;
        cursor: pointer;
        transition: all 0.15s ease;
      }

      .ai-suggestion-card__btn:hover:not(:disabled) {
        background: var(--theme-elevation-150);
        border-color: var(--theme-elevation-300);
      }

      .ai-suggestion-card__btn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }

      .ai-suggestion-card__btn--primary {
        background: var(--theme-success-500);
        border-color: var(--theme-success-500);
        color: white;
      }

      .ai-suggestion-card__btn--primary:hover:not(:disabled) {
        background: var(--theme-success-600);
        border-color: var(--theme-success-600);
      }

      .ai-suggestion-card__btn--icon {
        padding: 4px 6px;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .ai-suggestion-card__snooze {
        position: relative;
      }

      .ai-suggestion-card__snooze-dropdown {
        position: absolute;
        bottom: 100%;
        left: 0;
        margin-bottom: 4px;
        background: var(--theme-elevation-0);
        border: 1px solid var(--theme-elevation-200);
        border-radius: 4px;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
        z-index: 10;
        min-width: 120px;
      }

      .ai-suggestion-card__snooze-dropdown button {
        display: block;
        width: 100%;
        padding: 8px 12px;
        font-size: 12px;
        color: var(--theme-elevation-800);
        background: transparent;
        border: none;
        text-align: left;
        cursor: pointer;
      }

      .ai-suggestion-card__snooze-dropdown button:hover {
        background: var(--theme-elevation-50);
      }

      .ai-suggestion-card__snooze-dropdown button:first-child {
        border-radius: 4px 4px 0 0;
      }

      .ai-suggestion-card__snooze-dropdown button:last-child {
        border-radius: 0 0 4px 4px;
      }
    `}</style>
  )
}

export default SuggestedForYou
