/**
 * Admin component string-path constants.
 * These must exactly match the './client' export in package.json.
 */
export const COPILOT_PROVIDER_PATH = '@bunyaan/payload-ai/client#CopilotProvider' as const

export const COPILOT_LAUNCHER_PATH = '@bunyaan/payload-ai/client#CopilotLauncher' as const

// ---------------------------------------------------------------------------
// View paths — must match the ./admin/* wildcard in package.json exports.
// File: plugins/ai/src/admin/views/AIReviewQueueView.tsx
//       resolved as @bunyaan/payload-ai/admin/views/AIReviewQueueView
// ---------------------------------------------------------------------------
export const REVIEW_QUEUE_VIEW_PATH =
  '@bunyaan/payload-ai/admin/views/AIReviewQueueView#AIReviewQueueView' as const

export const DATA_ACCESS_VIEW_PATH =
  '@bunyaan/payload-ai/admin/views/AIDataAccessView#AIDataAccessView' as const
