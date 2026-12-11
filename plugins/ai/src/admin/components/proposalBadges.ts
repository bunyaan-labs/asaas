import type React from 'react'
import type { ProposalOperation, ProposalState } from '../../trust/types'

export const OPERATION_META: Record<
  ProposalOperation,
  { label: string; bg: string; color: string; border: string }
> = {
  create: {
    label: 'Create',
    bg: 'var(--theme-success-50, #f0fdf4)',
    color: 'var(--theme-success-700, #15803d)',
    border: 'var(--theme-success-200, #bbf7d0)',
  },
  update: {
    label: 'Update',
    bg: 'var(--theme-info-50, #eff6ff)',
    color: 'var(--theme-info-700, #1d4ed8)',
    border: 'var(--theme-info-200, #bfdbfe)',
  },
  delete: {
    label: 'Delete',
    bg: 'var(--theme-error-50, #fef2f2)',
    color: 'var(--theme-error-700, #b91c1c)',
    border: 'var(--theme-error-200, #fecaca)',
  },
  publish: {
    label: 'Publish',
    bg: 'var(--theme-success-50, #f0fdf4)',
    color: 'var(--theme-success-700, #15803d)',
    border: 'var(--theme-success-200, #bbf7d0)',
  },
  unpublish: {
    label: 'Unpublish',
    bg: 'var(--theme-warning-50, #fffbeb)',
    color: 'var(--theme-warning-700, #b45309)',
    border: 'var(--theme-warning-200, #fde68a)',
  },
}

export const STATE_META: Record<
  ProposalState,
  { label: string; bg: string; color: string; border: string }
> = {
  pending: {
    label: 'Pending Review',
    bg: 'var(--theme-warning-50, #fffbeb)',
    color: 'var(--theme-warning-700, #b45309)',
    border: 'var(--theme-warning-200, #fde68a)',
  },
  approved: {
    label: 'Approved',
    bg: 'var(--theme-info-50, #eff6ff)',
    color: 'var(--theme-info-700, #1d4ed8)',
    border: 'var(--theme-info-200, #bfdbfe)',
  },
  scheduled: {
    label: 'Scheduled',
    bg: 'var(--theme-info-50, #eff6ff)',
    color: 'var(--theme-info-700, #1d4ed8)',
    border: 'var(--theme-info-200, #bfdbfe)',
  },
  staged: {
    label: 'Staged',
    bg: 'var(--theme-elevation-100, #f3f4f6)',
    color: 'var(--theme-elevation-700, #374151)',
    border: 'var(--theme-elevation-200, #e5e7eb)',
  },
  applying: {
    label: 'Applying…',
    bg: 'var(--theme-info-50, #eff6ff)',
    color: 'var(--theme-info-700, #1d4ed8)',
    border: 'var(--theme-info-200, #bfdbfe)',
  },
  applied: {
    label: 'Applied',
    bg: 'var(--theme-success-50, #f0fdf4)',
    color: 'var(--theme-success-700, #15803d)',
    border: 'var(--theme-success-200, #bbf7d0)',
  },
  applied_as_draft: {
    label: 'Saved as Draft',
    bg: 'var(--theme-warning-50, #fffbeb)',
    color: 'var(--theme-warning-700, #b45309)',
    border: 'var(--theme-warning-200, #fde68a)',
  },
  published: {
    label: 'Published',
    bg: 'var(--theme-success-50, #f0fdf4)',
    color: 'var(--theme-success-700, #15803d)',
    border: 'var(--theme-success-200, #bbf7d0)',
  },
  rejected: {
    label: 'Rejected',
    bg: 'var(--theme-error-50, #fef2f2)',
    color: 'var(--theme-error-700, #b91c1c)',
    border: 'var(--theme-error-200, #fecaca)',
  },
  expired: {
    label: 'Expired',
    bg: 'var(--theme-elevation-100, #f3f4f6)',
    color: 'var(--theme-elevation-600, #4b5563)',
    border: 'var(--theme-elevation-200, #e5e7eb)',
  },
  cancelled: {
    label: 'Cancelled',
    bg: 'var(--theme-elevation-100, #f3f4f6)',
    color: 'var(--theme-elevation-600, #4b5563)',
    border: 'var(--theme-elevation-200, #e5e7eb)',
  },
  stale: {
    label: 'Stale',
    bg: 'var(--theme-warning-50, #fffbeb)',
    color: 'var(--theme-warning-700, #b45309)',
    border: 'var(--theme-warning-200, #fde68a)',
  },
  failed: {
    label: 'Failed',
    bg: 'var(--theme-error-50, #fef2f2)',
    color: 'var(--theme-error-700, #b91c1c)',
    border: 'var(--theme-error-200, #fecaca)',
  },
  draft_discarded: {
    label: 'Draft Discarded',
    bg: 'var(--theme-elevation-100, #f3f4f6)',
    color: 'var(--theme-elevation-600, #4b5563)',
    border: 'var(--theme-elevation-200, #e5e7eb)',
  },
  reverted: {
    label: 'Reverted',
    bg: 'var(--theme-elevation-100, #f3f4f6)',
    color: 'var(--theme-elevation-600, #4b5563)',
    border: 'var(--theme-elevation-200, #e5e7eb)',
  },
}

export function pillStyle(palette: {
  bg: string
  color: string
  border: string
}): React.CSSProperties {
  return {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    padding: '2px 8px',
    borderRadius: '999px',
    fontSize: '11px',
    fontWeight: 600,
    lineHeight: 1.4,
    whiteSpace: 'nowrap',
    background: palette.bg,
    color: palette.color,
    border: `1px solid ${palette.border}`,
  }
}

export function canUndoProposalState(state: ProposalState): boolean {
  return state !== 'pending' && state !== 'applying'
}
