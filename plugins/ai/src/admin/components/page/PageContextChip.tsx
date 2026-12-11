'use client'

import type { ReactNode } from 'react'
import type { ViewType } from '../../../pageContext/schema'

export interface PageContextChipProps {
  /** Current view type */
  view: ViewType
  /** Collection slug if on a collection page */
  collection?: string
  /** Global slug if on a global page */
  global?: string
  /** Document title if editing a specific document */
  documentTitle?: string
  /** Whether there are unsaved changes */
  hasUnsavedChanges?: boolean
  /** Whether there are validation errors */
  hasValidationErrors?: boolean
  /** Custom view name */
  customView?: string
  /** Locale code */
  locale?: string
}

/**
 * View type icons using simple text/emoji for maximum compatibility.
 */
const VIEW_ICONS: Record<ViewType, string> = {
  dashboard: '🏠',
  list: '📋',
  edit: '✏️',
  create: '➕',
  global: '⚙️',
  versions: '📜',
  account: '👤',
  custom: '🔧',
}

/**
 * View type labels for display.
 */
const VIEW_LABELS: Record<ViewType, string> = {
  dashboard: 'Dashboard',
  list: 'List',
  edit: 'Edit',
  create: 'Create',
  global: 'Global',
  versions: 'Versions',
  account: 'Account',
  custom: 'Custom',
}

/**
 * PageContextChip - Shows a compact summary of the current page context.
 *
 * Displayed in the Copilot UI to show the AI's understanding of where
 * the user currently is. Includes:
 * - View type icon
 * - Collection/global/document name
 * - Status indicators (unsaved changes, validation errors)
 * - Locale badge
 */
export function PageContextChip({
  view,
  collection,
  global,
  documentTitle,
  hasUnsavedChanges,
  hasValidationErrors,
  customView,
  locale,
}: PageContextChipProps) {
  // Build the display text
  const parts: ReactNode[] = []

  // Icon and view type
  parts.push(
    <span key="icon" className="ai-context-chip__icon" aria-hidden="true">
      {VIEW_ICONS[view]}
    </span>,
  )

  // Resource name
  if (collection) {
    if (documentTitle) {
      parts.push(
        <span key="resource" className="ai-context-chip__resource">
          {collection} › <strong>{documentTitle}</strong>
        </span>,
      )
    } else {
      parts.push(
        <span key="resource" className="ai-context-chip__resource">
          {collection}
        </span>,
      )
    }
  } else if (global) {
    parts.push(
      <span key="resource" className="ai-context-chip__resource">
        {global}
      </span>,
    )
  } else if (customView) {
    parts.push(
      <span key="resource" className="ai-context-chip__resource">
        {customView}
      </span>,
    )
  } else {
    parts.push(
      <span key="resource" className="ai-context-chip__resource">
        {VIEW_LABELS[view]}
      </span>,
    )
  }

  // Status indicators
  const indicators: ReactNode[] = []

  if (hasUnsavedChanges) {
    indicators.push(
      <span
        key="unsaved"
        className="ai-context-chip__indicator ai-context-chip__indicator--warning"
        title="Unsaved changes"
      >
        ●
      </span>,
    )
  }

  if (hasValidationErrors) {
    indicators.push(
      <span
        key="errors"
        className="ai-context-chip__indicator ai-context-chip__indicator--error"
        title="Validation errors"
      >
        !
      </span>,
    )
  }

  // Locale badge
  if (locale) {
    indicators.push(
      <span key="locale" className="ai-context-chip__locale" title={`Locale: ${locale}`}>
        {locale.toUpperCase()}
      </span>,
    )
  }

  return (
    <div className="ai-context-chip" role="status" aria-live="polite">
      <style>{`
        .ai-context-chip {
          display: inline-flex;
          align-items: center;
          gap: 0.375rem;
          padding: 0.25rem 0.5rem;
          background: var(--theme-elevation-50, #f9fafb);
          border: 1px solid var(--theme-elevation-150, #e5e7eb);
          border-radius: 9999px;
          font-size: 0.75rem;
          color: var(--theme-elevation-800, #1f2937);
          max-width: 100%;
          overflow: hidden;
        }
        
        .ai-context-chip__icon {
          flex-shrink: 0;
          font-size: 0.875rem;
        }
        
        .ai-context-chip__resource {
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        
        .ai-context-chip__resource strong {
          font-weight: 600;
        }
        
        .ai-context-chip__indicator {
          flex-shrink: 0;
          width: 0.5rem;
          height: 0.5rem;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.625rem;
          font-weight: bold;
        }
        
        .ai-context-chip__indicator--warning {
          color: var(--theme-warning-500, #f59e0b);
        }
        
        .ai-context-chip__indicator--error {
          color: var(--theme-error-500, #ef4444);
        }
        
        .ai-context-chip__locale {
          flex-shrink: 0;
          padding: 0.125rem 0.25rem;
          background: var(--theme-elevation-100, #f3f4f6);
          border-radius: 0.25rem;
          font-size: 0.625rem;
          font-weight: 600;
          text-transform: uppercase;
        }
        
        /* Dark mode support */
        @media (prefers-color-scheme: dark) {
          .ai-context-chip {
            background: var(--theme-elevation-100, #1f2937);
            border-color: var(--theme-elevation-200, #374151);
            color: var(--theme-elevation-50, #f9fafb);
          }
          
          .ai-context-chip__locale {
            background: var(--theme-elevation-200, #374151);
          }
        }
        
        /* RTL support */
        [dir="rtl"] .ai-context-chip {
          flex-direction: row-reverse;
        }
      `}</style>
      {parts}
      {indicators.length > 0 && (
        <span className="ai-context-chip__indicators">{indicators}</span>
      )}
    </div>
  )
}

/**
 * Minimal chip for use in constrained spaces.
 */
export function PageContextChipMini({
  view,
  collection,
  global,
  hasUnsavedChanges,
  hasValidationErrors,
}: Pick<
  PageContextChipProps,
  'view' | 'collection' | 'global' | 'hasUnsavedChanges' | 'hasValidationErrors'
>) {
  const icon = VIEW_ICONS[view]
  const name = collection ?? global ?? VIEW_LABELS[view]

  return (
    <span
      className="ai-context-chip-mini"
      title={`${VIEW_LABELS[view]}: ${name}${hasUnsavedChanges ? ' (unsaved)' : ''}${hasValidationErrors ? ' (errors)' : ''}`}
    >
      <style>{`
        .ai-context-chip-mini {
          display: inline-flex;
          align-items: center;
          gap: 0.25rem;
          font-size: 0.75rem;
          color: var(--theme-elevation-600, #4b5563);
        }
        
        .ai-context-chip-mini__indicator {
          width: 0.375rem;
          height: 0.375rem;
          border-radius: 50%;
        }
        
        .ai-context-chip-mini__indicator--warning {
          background: var(--theme-warning-500, #f59e0b);
        }
        
        .ai-context-chip-mini__indicator--error {
          background: var(--theme-error-500, #ef4444);
        }
      `}</style>
      <span aria-hidden="true">{icon}</span>
      <span>{name}</span>
      {hasUnsavedChanges && (
        <span className="ai-context-chip-mini__indicator ai-context-chip-mini__indicator--warning" />
      )}
      {hasValidationErrors && (
        <span className="ai-context-chip-mini__indicator ai-context-chip-mini__indicator--error" />
      )}
    </span>
  )
}
