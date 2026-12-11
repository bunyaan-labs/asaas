'use client'

import React, { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useFrontendEdit } from '../FrontendEdit.provider'

/**
 * FrontendEditToolbar
 *
 * A floating pill displayed in the bottom corner when the current user
 * has edit permissions. Clicking it toggles "edit mode" for all EditableText,
 * EditableImage, and EditableBackground components on the page.
 *
 * Rendered via createPortal directly into document.body with max z-index (2147483647)
 * to guarantee it always stays on top of all page elements, dialogs, drawers, and
 * modals without being trapped in ancestor stacking contexts.
 */
export const FrontendEditToolbar: React.FC = () => {
  const { canEdit, editModeActive, toggleEditMode, user, locale } = useFrontendEdit()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!canEdit || !mounted || typeof document === 'undefined') return null

  const isArabic = locale === 'ar' || locale?.startsWith('ar-') || locale?.startsWith('ar_')

  const toolbarNode = (
    <div
      className="fixed bottom-6 end-6 z-[2147483647] !z-[2147483647] flex items-center gap-2 rounded-full shadow-2xl border px-4 py-2 backdrop-blur-md transition-all select-none pointer-events-auto"
      style={{
        zIndex: 2147483647,
        background: editModeActive ? 'var(--primary)' : 'var(--surface)',
        borderColor: editModeActive ? 'var(--primary)' : 'var(--border)',
      }}
      role="toolbar"
      aria-label={isArabic ? 'شريط أدوات التعديل في الواجهة' : 'Frontend edit toolbar'}
      aria-live="polite"
    >
      {/* User avatar initials */}
      <span
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-all shadow-xs"
        style={{
          background: editModeActive ? 'var(--surface)' : 'var(--primary)',
          color: editModeActive ? 'var(--primary)' : 'var(--primary-foreground)',
        }}
        title={user?.email}
        aria-hidden="true"
      >
        {user?.email?.[0]?.toUpperCase() ?? 'A'}
      </span>

      {/* Toggle button */}
      <button
        onClick={toggleEditMode}
        type="button"
        className="flex items-center gap-1.5 text-sm font-semibold transition-all cursor-pointer hover:opacity-90 active:scale-95"
        style={{ color: editModeActive ? 'var(--surface)' : 'var(--primary)' }}
        aria-pressed={editModeActive}
        aria-label={
          editModeActive
            ? isArabic
              ? 'تعطيل وضع التعديل'
              : 'Disable edit mode'
            : isArabic
              ? 'تفعيل وضع التعديل'
              : 'Enable edit mode'
        }
      >
        <svg
          className="h-4 w-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
          />
        </svg>
        <span>
          {editModeActive
            ? isArabic
              ? 'جارٍ التعديل'
              : 'Editing'
            : isArabic
              ? 'تعديل الصفحة'
              : 'Edit Page'}
        </span>
      </button>

      {/* Active indicator dot */}
      {editModeActive && (
        <span
          role="status"
          aria-label="Edit mode active"
          className="h-2.5 w-2.5 shrink-0 rounded-full bg-current opacity-90 animate-pulse"
        />
      )}
    </div>
  )

  return createPortal(toolbarNode, document.body)
}

export default FrontendEditToolbar
