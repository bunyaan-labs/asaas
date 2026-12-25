import type { Config, Plugin } from 'payload'
import type { FrontendEditorPluginOptions, ResolvedFrontendEditorConfig } from './types'
import { defaultIsAdmin, defaultIsEditor } from './auth/roleChecks'
import { inlineEditEndpoint } from './endpoints/inlineEdit'
import {
  inlineEditImageEndpoint,
  inlineEditImageListEndpoint,
} from './endpoints/inlineEditImage'
import { inlineMoveBlockEndpoint } from './endpoints/inlineMoveBlock'
import {
  inlineBlockSettingsEndpoint,
  inlineBlockSettingsPostEndpoint,
} from './endpoints/inlineBlockSettings'
import { createRateLimiter } from './utils/rateLimiter'

/**
 * frontendEditorPlugin — Payload CMS plugin for live in-page visual inline editing.
 *
 * Injects two secure endpoints:
 * - POST /api/inline-edit       — updates text fields inside layout blocks
 * - POST /api/inline-edit-image — uploads a new image and updates an upload field
 *
 * Works with any Payload CMS 3.x project; not tied to Asaas or specific collection slugs.
 */
export const frontendEditorPlugin =
  (options: FrontendEditorPluginOptions = {}): Plugin =>
  (incomingConfig: Config): Config => {
    if (options.disabled) return incomingConfig

    // Build the fully-resolved config. This is stored in config.custom so that
    // both endpoints can read it from req.payload.config.custom.frontendEditor
    // without relying on any module-level mutable state.
    const resolvedConfig: ResolvedFrontendEditorConfig = {
      collections: {
        pages: options.collections?.pages ?? 'pages',
        media: options.collections?.media ?? 'media',
      },
      fields: {
        layout: options.fields?.layout ?? 'layout',
      },
      roleChecks: {
        isAdmin: options.isAdmin ?? defaultIsAdmin,
        isEditor: options.isEditor ?? defaultIsEditor,
      },
      allowedFields: options.allowedFields,
      csrfProtection: options.csrfProtection ?? false,
      rateLimiter: options.rateLimit
        ? createRateLimiter(typeof options.rateLimit === 'object' ? options.rateLimit : {})
        : undefined,
      sanitizeMode: options.sanitizeMode ?? 'stripHtml',
    }

    const config = { ...incomingConfig }

    // Store resolved config so endpoints can retrieve it from the request
    config.custom = {
      ...config.custom,
      frontendEditor: resolvedConfig,
    }

    if (!config.endpoints) config.endpoints = []

    const endpointsToInject = [
      options.endpoints?.inlineEdit !== false ? inlineEditEndpoint : null,
      options.endpoints?.inlineEditImage !== false ? inlineEditImageListEndpoint : null,
      options.endpoints?.inlineEditImage !== false ? inlineEditImageEndpoint : null,
      inlineMoveBlockEndpoint,
      inlineBlockSettingsEndpoint,
      inlineBlockSettingsPostEndpoint,
    ].filter(Boolean)

    for (const ep of endpointsToInject) {
      if (ep && !config.endpoints.some((e) => e.path === ep.path && e.method === ep.method)) {
        config.endpoints.push(ep)
      }
    }

    return config
  }

/**
 * @deprecated Use `frontendEditorPlugin` instead. This alias will be removed in v2.0.
 *
 * Migration:
 * ```typescript
 * // Before
 * import { asaasFrontendEditorPlugin } from '@bunyaan/payload-frontend-editor'
 * // After
 * import { frontendEditorPlugin } from '@bunyaan/payload-frontend-editor'
 * ```
 */
export const asaasFrontendEditorPlugin = frontendEditorPlugin

export default frontendEditorPlugin

// ── Re-exports ───────────────────────────────────────────────────────────────
export { editableImageField } from './editableImage.field'
export { inlineEditEndpoint } from './endpoints/inlineEdit'
export {
  inlineEditImageEndpoint,
  inlineEditImageListEndpoint,
} from './endpoints/inlineEditImage'
export { inlineMoveBlockEndpoint } from './endpoints/inlineMoveBlock'
export {
  inlineBlockSettingsEndpoint,
  inlineBlockSettingsPostEndpoint,
} from './endpoints/inlineBlockSettings'
export * from './types'
export type { AsaasRoleCheck, AsaasRoleUser, ResolvedRoleChecks } from './auth/roleChecks'
export { getRoleChecksFromRequest } from './auth/roleChecks'
// Client components & hooks
export {
  FrontendEditProvider,
  useFrontendEdit,
  FrontendEditToolbar,
  EditableText,
  EditableImage,
  EditableBackground,
} from './client'

// Utility exports — useful for consumers building custom endpoints or tests
export { isValidFieldPath, getNestedField, setNestedField } from './utils/fieldPath'
export { sanitizeText, type SanitizeMode } from './utils/sanitize'
export { createRateLimiter, type RateLimiterOptions, type RateLimiter } from './utils/rateLimiter'
export { detectClientLocale, useLocale } from './utils/useLocale'
