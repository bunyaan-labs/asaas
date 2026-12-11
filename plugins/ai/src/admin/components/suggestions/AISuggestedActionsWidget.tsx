'use client'

import { useCallback, useEffect, useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { getSuggestionsAction, dismissSuggestionAction } from '../../../actions/suggestions.action'
import type { SuggestionResult } from '../../../suggestions/computeSuggestions'
import type { Signal } from '../../../suggestions/defineSignal'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface AISuggestedActionsWidgetProps {
  /** Maximum suggestions to show (default: 5) */
  limit?: number
}

type WidgetState = 'loading' | 'loaded' | 'error' | 'empty' | 'hidden'

// ---------------------------------------------------------------------------
// Module-level suggestions cache: deduplicates concurrent fetches and caches
// results for 5 seconds (same TTL as statusCache.ts).
// Shape mirrors plugins/social/src/utilities/statusCache.ts.
// ---------------------------------------------------------------------------

interface SuggestionsActionResult {
  ok: boolean
  suggestions?: SuggestionResult[]
  error?: string
}

const suggestionsCache: {
  data: SuggestionsActionResult | null
  expiresAt: number
  pending: Promise<SuggestionsActionResult> | null
  get(limit: number): Promise<SuggestionsActionResult>
} = {
  data: null,
  expiresAt: 0,
  pending: null,

  async get(limit: number): Promise<SuggestionsActionResult> {
    const now = Date.now()
    // Return cached result if still fresh
    if (this.data !== null && this.expiresAt > now) return this.data
    // Deduplicate: return the existing in-flight promise
    if (this.pending) return this.pending

    // Start a new fetch and store the promise for deduplication
    this.pending = getSuggestionsAction({ limit })
      .then((result) => {
        this.data = result
        this.expiresAt = Date.now() + 5_000 // 5-second TTL
        this.pending = null
        return result
      })
      .catch(() => {
        this.pending = null
        return { ok: false, error: 'Failed to fetch suggestions' } as SuggestionsActionResult
      })

    return this.pending
  },
}

// ---------------------------------------------------------------------------
// AISuggestedActionsWidget
// ---------------------------------------------------------------------------

/**
 * Dashboard widget showing top AI-generated suggestions.
 *
 * Follows the same pattern as AIPendingReviewWidget:
 * - Hidden when suggestions.proactive === false or plugins.ai === false
 * - Shows top suggestions with "View all" link
 * - Each item: severity icon, title, quick action
 */
export function AISuggestedActionsWidget({ limit = 5 }: AISuggestedActionsWidgetProps) {
  const router = useRouter()
  const [suggestions, setSuggestions] = useState<SuggestionResult[]>([])
  const [state, setState] = useState<WidgetState>('loading')
  const [actionPending, setActionPending] = useState<string | null>(null)
  const fetchedRef = useRef(false)

  // Fetch suggestions on mount (uses module-level cache to deduplicate concurrent requests)
  const fetchSuggestions = useCallback(async () => {
    if (fetchedRef.current) return
    fetchedRef.current = true

    setState('loading')
    try {
      const result = await suggestionsCache.get(limit)

      if (result.ok && result.suggestions) {
        setSuggestions(result.suggestions)
        setState(result.suggestions.length > 0 ? 'loaded' : 'empty')
      } else {
        // Widget is hidden if the feature is disabled
        if (result.error === 'Suggestions disabled') {
          setState('hidden')
        } else {
          setState('error')
        }
      }
    } catch {
      setState('error')
    }
  }, [limit])

  useEffect(() => {
    fetchSuggestions()
  }, [fetchSuggestions])

  // Handle navigation to suggestion
  const handleOpen = useCallback(
    (suggestion: SuggestionResult) => {
      if (suggestion.action.href) {
        router.push(suggestion.action.href)
      }
    },
    [router],
  )

  // Handle dismiss action
  const handleDismiss = useCallback(async (suggestion: SuggestionResult, e: React.MouseEvent) => {
    e.stopPropagation()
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

  // Hidden state — don't render anything
  if (state === 'hidden') {
    return null
  }

  // Loading state
  if (state === 'loading') {
    return (
      <div className="ai-suggested-actions-widget">
        <WidgetHeader />
        <div className="ai-suggested-actions-widget__skeleton">
          {[1, 2, 3].map((i) => (
            <div key={i} className="ai-suggested-actions-widget__skeleton-item" />
          ))}
        </div>
        <WidgetStyles />
      </div>
    )
  }

  // Error state
  if (state === 'error') {
    return (
      <div className="ai-suggested-actions-widget">
        <WidgetHeader />
        <p className="ai-suggested-actions-widget__error">Could not load suggestions</p>
        <button
          type="button"
          className="ai-suggested-actions-widget__retry"
          onClick={() => {
            fetchedRef.current = false
            fetchSuggestions()
          }}
        >
          Retry
        </button>
        <WidgetStyles />
      </div>
    )
  }

  // Empty state
  if (state === 'empty' || suggestions.length === 0) {
    return (
      <div className="ai-suggested-actions-widget ai-suggested-actions-widget--empty">
        <WidgetHeader />
        <p className="ai-suggested-actions-widget__empty">
          <CheckIcon />
          <span>All caught up!</span>
        </p>
        <WidgetStyles />
      </div>
    )
  }

  return (
    <div className="ai-suggested-actions-widget">
      <WidgetHeader showViewAll />

      <ul className="ai-suggested-actions-widget__list">
        {suggestions.map((suggestion) => (
          <li
            key={suggestion.key}
            className={`ai-suggested-actions-widget__item ai-suggested-actions-widget__item--${suggestion.severity}`}
          >
            <button
              type="button"
              className="ai-suggested-actions-widget__item-btn"
              onClick={() => handleOpen(suggestion)}
              disabled={!suggestion.action.href}
            >
              <SeverityIcon severity={suggestion.severity} />
              <span className="ai-suggested-actions-widget__item-title">{suggestion.title.en}</span>
              {suggestion.evidence.count && suggestion.evidence.count > 0 && (
                <span className="ai-suggested-actions-widget__item-count">
                  {suggestion.evidence.count}
                </span>
              )}
            </button>

            <button
              type="button"
              className="ai-suggested-actions-widget__dismiss"
              onClick={(e) => handleDismiss(suggestion, e)}
              disabled={actionPending === suggestion.key}
              title="Dismiss"
            >
              <DismissIcon />
            </button>
          </li>
        ))}
      </ul>

      <WidgetStyles />
    </div>
  )
}

// ---------------------------------------------------------------------------
// WidgetHeader
// ---------------------------------------------------------------------------

function WidgetHeader({ showViewAll = false }: { showViewAll?: boolean }) {
  return (
    <div className="ai-suggested-actions-widget__header">
      <h3 className="ai-suggested-actions-widget__title">
        <SparklesIcon />
        AI Suggestions
      </h3>
      {showViewAll && (
        <a href="/admin/ai-suggestions" className="ai-suggested-actions-widget__view-all">
          View all
        </a>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Computes a client-side fingerprint for a suggestion.
 */
function computeClientFingerprint(signal: Signal): string {
  const sortedIds = signal.evidence.ids?.slice().sort().join(',') ?? ''
  const countBucket = getCountBucket(signal.evidence.count ?? 0)
  const content = `${signal.key}|${sortedIds}|${countBucket}`
  let hash = 0
  for (let i = 0; i < content.length; i++) {
    const char = content.charCodeAt(i)
    hash = (hash << 5) - hash + char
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

// ---------------------------------------------------------------------------
// Icons
// ---------------------------------------------------------------------------

function SparklesIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="currentColor"
      className="ai-suggested-actions-widget__sparkles"
    >
      <path d="M12 2L14.09 8.26L20 9.27L15.55 14.14L16.91 20.02L12 16.77L7.09 20.02L8.45 14.14L4 9.27L9.91 8.26L12 2Z" />
    </svg>
  )
}

function SeverityIcon({ severity }: { severity: Signal['severity'] }) {
  const colors = {
    critical: 'var(--theme-error-500)',
    warning: 'var(--theme-warning-500)',
    info: 'var(--theme-elevation-400)',
  }

  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill={colors[severity]}
      className="ai-suggested-actions-widget__severity-icon"
    >
      <circle cx="12" cy="12" r="10" />
    </svg>
  )
}

function DismissIcon() {
  return (
    <svg
      width="12"
      height="12"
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

function CheckIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="var(--theme-success-500)"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  )
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

function WidgetStyles() {
  return (
    <style jsx global>{`
      .ai-suggested-actions-widget {
        background: var(--theme-elevation-0);
        border: 1px solid var(--theme-elevation-100);
        border-radius: 8px;
        padding: 16px;
      }

      .ai-suggested-actions-widget__header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 12px;
      }

      .ai-suggested-actions-widget__title {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 14px;
        font-weight: 600;
        color: var(--theme-elevation-800);
        margin: 0;
      }

      .ai-suggested-actions-widget__sparkles {
        color: var(--theme-warning-500);
      }

      .ai-suggested-actions-widget__view-all {
        font-size: 12px;
        color: var(--theme-elevation-500);
        text-decoration: none;
      }

      .ai-suggested-actions-widget__view-all:hover {
        color: var(--theme-elevation-800);
        text-decoration: underline;
      }

      .ai-suggested-actions-widget__list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 4px;
      }

      .ai-suggested-actions-widget__item {
        display: flex;
        align-items: center;
        gap: 4px;
        padding: 0;
        border-radius: 4px;
      }

      .ai-suggested-actions-widget__item-btn {
        flex: 1;
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px;
        font-size: 13px;
        color: var(--theme-elevation-800);
        background: transparent;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        text-align: left;
        transition: background 0.15s ease;
      }

      .ai-suggested-actions-widget__item-btn:hover:not(:disabled) {
        background: var(--theme-elevation-50);
      }

      .ai-suggested-actions-widget__item-btn:disabled {
        cursor: default;
      }

      .ai-suggested-actions-widget__item-title {
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ai-suggested-actions-widget__item-count {
        font-size: 11px;
        font-weight: 600;
        color: var(--theme-elevation-500);
        background: var(--theme-elevation-100);
        padding: 2px 6px;
        border-radius: 10px;
      }

      .ai-suggested-actions-widget__dismiss {
        padding: 6px;
        color: var(--theme-elevation-400);
        background: transparent;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        opacity: 0;
        transition: all 0.15s ease;
      }

      .ai-suggested-actions-widget__item:hover .ai-suggested-actions-widget__dismiss {
        opacity: 1;
      }

      .ai-suggested-actions-widget__dismiss:hover {
        color: var(--theme-elevation-600);
        background: var(--theme-elevation-100);
      }

      .ai-suggested-actions-widget__dismiss:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }

      .ai-suggested-actions-widget__skeleton {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }

      .ai-suggested-actions-widget__skeleton-item {
        height: 36px;
        background: var(--theme-elevation-50);
        border-radius: 4px;
        animation: ai-widget-skeleton-pulse 1.5s ease-in-out infinite;
      }

      @keyframes ai-widget-skeleton-pulse {
        0%,
        100% {
          opacity: 0.4;
        }
        50% {
          opacity: 0.7;
        }
      }

      .ai-suggested-actions-widget__error,
      .ai-suggested-actions-widget__empty {
        font-size: 13px;
        color: var(--theme-elevation-500);
        text-align: center;
        padding: 16px;
        margin: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
      }

      .ai-suggested-actions-widget__retry {
        display: block;
        margin: 0 auto;
        padding: 6px 16px;
        font-size: 12px;
        color: var(--theme-elevation-800);
        background: var(--theme-elevation-100);
        border: 1px solid var(--theme-elevation-200);
        border-radius: 4px;
        cursor: pointer;
      }

      .ai-suggested-actions-widget__retry:hover {
        background: var(--theme-elevation-150);
      }
    `}</style>
  )
}

export default AISuggestedActionsWidget
