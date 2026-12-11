/**
 * Asaas Frontend Visual In-Page Editor Subsystem
 *
 * Provides inline text/image/background editing directly on the frontend for
 * authorized editors, including `<EditableText>`, `<EditableImage>`,
 * `<EditableBackground>`, `<FrontendEditToolbar>`, and the `editableImageField()`
 * Payload schema field factory.
 *
 * Developers using `@bunyaan/asaas` do NOT need to install
 * `@bunyaan/payload-frontend-editor` separately — everything is re-exported here.
 *
 * @example
 * ```typescript
 * import { EditableText, editableImageField } from '@bunyaan/asaas/frontendEditor'
 * ```
 */

// ── 1. Plugin Factory ───────────────────────────────────────────────────────
export {
  frontendEditorPlugin,
  default as frontendEditorPluginDefault,
} from '@bunyaan/payload-frontend-editor'

/**
 * @deprecated Use `frontendEditorPlugin` from `@bunyaan/asaas/frontendEditor` instead.
 */
export { asaasFrontendEditorPlugin } from '@bunyaan/payload-frontend-editor'

// ── 2. Client UI Components & Context ────────────────────────────────────────
import {
  FrontendEditProvider,
  useFrontendEdit,
  FrontendEditToolbar,
  EditableText,
  EditableImage,
  EditableBackground,
} from '@bunyaan/payload-frontend-editor/client'

export {
  FrontendEditProvider,
  useFrontendEdit,
  FrontendEditToolbar,
  EditableText,
  EditableImage,
  EditableBackground,
}

// ── 3. Schema Field Factory ──────────────────────────────────────────────────
export { editableImageField } from '@bunyaan/payload-frontend-editor'

// ── 4. Endpoint Definitions ──────────────────────────────────────────────────
export { inlineEditEndpoint, inlineEditImageEndpoint } from '@bunyaan/payload-frontend-editor'

// ── 5. Auth & Role Checks ────────────────────────────────────────────────────
export { getRoleChecksFromRequest } from '@bunyaan/payload-frontend-editor'

// ── 6. Security & Validation Utilities ──────────────────────────────────────
export {
  isValidFieldPath,
  setNestedField,
  sanitizeText,
  createRateLimiter,
} from '@bunyaan/payload-frontend-editor'

// ── 7. Types ─────────────────────────────────────────────────────────────────
export type {
  // Plugin config
  FrontendEditorPluginOptions,
  ResolvedFrontendEditorConfig,
  // Security options
  RateLimitOptions,
  SanitizeMode,
  // Request/response shapes
  InlineEditRequestBody,
  // Data types
  PageMedia,
  EditableUser,
  FrontendEditContextValue,
  // Role check types
  AsaasRoleCheck,
  AsaasRoleUser,
  ResolvedRoleChecks,
  // Rate limiter
  RateLimiter,
  RateLimiterOptions,
} from '@bunyaan/payload-frontend-editor'

// ── 8. Component prop types (derived from the actual components) ─────────────
import type React from 'react'
export type EditableTextProps = React.ComponentProps<typeof EditableText>
export type EditableImageProps = React.ComponentProps<typeof EditableImage>
export type EditableBackgroundProps = React.ComponentProps<typeof EditableBackground>
export type FrontendEditToolbarProps = React.ComponentProps<typeof FrontendEditToolbar>
