import type { AsaasRoleCheck } from './auth/roleChecks'
import type { RateLimiter, RateLimiterOptions } from './utils/rateLimiter'
import type { SanitizeMode } from './utils/sanitize'

/** Rate limit options exposed in plugin config (alias for RateLimiterOptions). */
export type RateLimitOptions = RateLimiterOptions
export type { SanitizeMode }

export interface PageMedia {
  id: string | number
  url?: string | null
  alt?: string | null
  filename?: string | null
  mimeType?: string | null
  filesize?: number | null
  width?: number | null
  height?: number | null
}

export interface EditableUser {
  id: string
  /**
   * Normalized role list — supports single-role (`role`) and multi-role
   * (`roles`) auth collections alike.
   */
  roles: string[]
  /** Optional display data (toolbar avatar/tooltip) — never used for access */
  email?: string
}

export interface FrontendEditContextValue {
  canEdit: boolean
  user: EditableUser | null
  editModeActive: boolean
  toggleEditMode: () => void
  /** Currently active frontend locale code (e.g. 'en', 'ar') */
  locale: string
}

export interface FrontendEditorPluginOptions {
  disabled?: boolean
  licenseKey?: string

  /**
   * Returns true when the request user holds admin privileges.
   *
   * Used by the inline-edit endpoints instead of the built-in role check.
   * Omit to keep the default single-`role` / `roles`-array check against the
   * `admin` role.
   */
  isAdmin?: AsaasRoleCheck

  /**
   * Returns true when the request user holds editor privileges.
   *
   * Omit to keep the default single-`role` / `roles`-array check against the
   * `editor` role.
   */
  isEditor?: AsaasRoleCheck

  /** Toggle individual endpoints on/off. Both are enabled by default. */
  endpoints?: {
    /** POST /api/inline-edit — text field updates. @default true */
    inlineEdit?: boolean
    /** POST /api/inline-edit-image — image upload + field update. @default true */
    inlineEditImage?: boolean
  }

  /**
   * Collection slug overrides.
   * Override these if your project uses different collection slugs than the
   * Asaas defaults.
   */
  collections?: {
    /**
     * The collection that contains pages with a layout blocks field.
     * @default 'pages'
     */
    pages?: string
    /**
     * The upload collection used for inline image uploads.
     * @default 'media'
     */
    media?: string
  }

  /**
   * Field name overrides.
   */
  fields?: {
    /**
     * The name of the blocks array field on the pages collection.
     * @default 'layout'
     */
    layout?: string
  }

  /**
   * Restrict which field paths may be updated via inline-edit endpoints.
   *
   * - **Array of strings**: only these exact dot-notation paths are editable
   *   (e.g. `['title', 'hero.subtitle', 'cta.label']`).
   * - **Function**: receives `(fieldPath, blockType)` and returns `true` to
   *   allow the edit. Use this for dynamic rules (e.g. deny editing
   *   certain block types).
   * - **Omit / `undefined`**: all validated paths are allowed (default).
   *
   * ⚠️  Path validation against prototype pollution is always applied
   * regardless of this option.
   *
   * @example
   * // Only allow editing title and description fields
   * allowedFields: ['title', 'description', 'hero.subtitle']
   *
   * @example
   * // Deny editing internal/system blocks
   * allowedFields: (field, blockType) => blockType !== 'systemBlock'
   */
  allowedFields?: string[] | ((fieldPath: string, blockType: string) => boolean)

  /**
   * Enable CSRF token validation on the inline-edit endpoints.
   *
   * When `true`, every POST request must include a matching
   * `x-csrf-token` header and `__Host-csrf-token` cookie.
   * Your frontend is responsible for generating and attaching the token.
   *
   * @default false
   */
  csrfProtection?: boolean

  /**
   * Optional server-side rate limiting for the inline-edit endpoints.
   *
   * Set to `true` to enable with defaults (30 requests / 60 s per user),
   * or pass an options object to customise the limits.
   *
   * @default false
   *
   * @example
   * ```typescript
   * // Enable with defaults
   * frontendEditorPlugin({ rateLimit: true })
   *
   * // Custom limits
   * frontendEditorPlugin({ rateLimit: { maxRequests: 10, windowMs: 30_000 } })
   * ```
   */
  rateLimit?: boolean | RateLimitOptions

  /**
   * Controls how text values are sanitized before being persisted.
   *
   * - `'stripHtml'` (default) — removes all HTML tags, leaving plain text.
   *   Best for titles, labels, and any field that stores a plain string.
   * - `'allowBasic'` — keeps safe inline formatting tags (`b`, `i`, `em`,
   *   `strong`, `code`, `br`, `span`, etc.) while stripping scripts, event
   *   handlers, and all other potentially dangerous content.
   * - `'none'` — skips sanitization entirely. Only use this if your content
   *   pipeline applies its own sanitization downstream.
   *
   * @default 'stripHtml'
   */
  sanitizeMode?: SanitizeMode | 'none'
}

/**
 * Resolved, fully-populated frontend editor config stored in
 * `payload.config.custom.frontendEditor` so endpoints can read it
 * from the request without relying on module-level state.
 */
export interface ResolvedFrontendEditorConfig {
  collections: {
    pages: string
    media: string
  }
  fields: {
    layout: string
  }
  roleChecks: {
    isAdmin: AsaasRoleCheck
    isEditor: AsaasRoleCheck
  }
  allowedFields?: string[] | ((fieldPath: string, blockType: string) => boolean)
  csrfProtection: boolean
  /** Resolved rate limiter instance, or undefined when rate limiting is disabled. */
  rateLimiter?: RateLimiter
  /** How text values are sanitized before persisting. @default 'stripHtml' */
  sanitizeMode: SanitizeMode | 'none'
}

/** Shape of the JSON body accepted by POST /api/inline-edit */
export interface InlineEditRequestBody {
  pageId: string
  blockId: string
  field: string
  value: string
  locale?: string
}

/** Shape of the JSON body accepted by POST /api/inline-move-block */
export interface InlineMoveBlockRequestBody {
  pageId: string
  blockId: string
  direction: 'up' | 'down'
  locale?: string
}

/** Response from POST /api/inline-move-block */
export interface InlineMoveBlockResponse {
  success: boolean
  message?: string
  newIndex?: number
}

// ── Block Settings Types ─────────────────────────────────────────────────────

/** Describes a single field in the block settings schema */
export interface BlockFieldSchema {
  /** Field name (dot-notation path within the block) */
  name: string
  /** Field type: select, checkbox, number, date, radio, group, text (for conditional text fields) */
  type: 'select' | 'checkbox' | 'number' | 'date' | 'radio' | 'group' | 'text'
  /** Human-readable label */
  label: string
  /** Options for select/radio fields */
  options?: Array<{ label: string; value: string }>
  /** Whether the field is required */
  required?: boolean
  /** Default value for the field */
  defaultValue?: unknown
  /** Nested fields for group type */
  fields?: BlockFieldSchema[]
  /**
   * Conditional visibility configuration.
   * When present, the field is only shown if the condition is met.
   */
  condition?: {
    /** The sibling field name to check */
    field: string
    /** The value(s) that make this field visible. Can be a single value or array of values. */
    equals: unknown | unknown[]
  }
}

/** Schema describing the editable fields for a block */
export interface BlockSettingsSchema {
  /** Block type slug */
  blockType: string
  /** Block ID */
  blockId: string
  /** Array of editable field schemas */
  fields: BlockFieldSchema[]
}

/** Request body for GET /api/inline-block-settings (query params) */
export interface InlineBlockSettingsRequestBody {
  pageId: string
  blockId: string
  locale?: string
}

/** Request body for POST /api/inline-block-settings */
export interface InlineBlockSettingsUpdateBody {
  pageId: string
  blockId: string
  locale?: string
  /** Field values keyed by field name */
  values: Record<string, unknown>
}

/** Response from GET /api/inline-block-settings */
export interface InlineBlockSettingsGetResponse {
  success: boolean
  schema?: BlockSettingsSchema
  values?: Record<string, unknown>
  error?: string
}

/** Response from POST /api/inline-block-settings */
export interface InlineBlockSettingsUpdateResponse {
  success: boolean
  message?: string
  error?: string
  validationErrors?: Array<{ field: string; message: string }>
}
