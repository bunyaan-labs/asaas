// Pure computation — no server-only imports needed.
import { z } from 'zod'

/**
 * Maximum bytes for the entire PageContextV2 JSON payload.
 * Exceeding this causes truncation, not rejection.
 */
export const MAX_CONTEXT_BYTES = 32_768 // 32KB

/**
 * Maximum characters for a single rich-text field excerpt.
 */
export const MAX_RICHTEXT_EXCERPT = 500

/**
 * Maximum dirty fields captured per snapshot.
 */
export const MAX_DIRTY_FIELDS = 50

/**
 * Maximum validation errors captured per snapshot.
 */
export const MAX_VALIDATION_ERRORS = 50

/**
 * Maximum selected IDs captured in list view.
 */
export const MAX_SELECTED_IDS = 100

/**
 * List view context from URL search params + useSelection.
 */
export const ListContextSchema = z.object({
  where: z.unknown().optional(),
  search: z.string().max(200).optional(),
  sort: z.string().optional(),
  page: z.number().optional(),
  limit: z.number().optional(),
  selectedIds: z.array(z.string()).max(MAX_SELECTED_IDS).optional(),
  totalDocs: z.number().optional(),
})

/**
 * Dirty field entry for edit view — captures the path and current unsaved value.
 */
export const DirtyFieldSchema = z.object({
  path: z.string(),
  value: z.unknown(),
})

/**
 * Validation error entry for edit view.
 */
export const ValidationErrorSchema = z.object({
  path: z.string(),
  message: z.string().max(300),
})

/**
 * Edit view context from useDocumentInfo + useForm/useAllFormFields.
 */
export const FormContextSchema = z.object({
  activeTab: z.string().max(80).optional(),
  focusedField: z.string().max(200).optional(), // dot path, e.g. 'meta.description'
  dirtyFields: z.array(DirtyFieldSchema).max(MAX_DIRTY_FIELDS).optional(),
  validationErrors: z.array(ValidationErrorSchema).max(MAX_VALIDATION_ERRORS).optional(),
  status: z.enum(['draft', 'published', 'changed']).optional(), // incl. "has unpublished changes"
})

/**
 * Admin view types that can be detected from the pathname and UI state.
 */
export const ViewTypeSchema = z.enum([
  'dashboard',
  'list',
  'edit',
  'create',
  'global',
  'versions',
  'account',
  'custom',
])

export type ViewType = z.infer<typeof ViewTypeSchema>
export type ListContext = z.infer<typeof ListContextSchema>
export type FormContext = z.infer<typeof FormContextSchema>
export type DirtyField = z.infer<typeof DirtyFieldSchema>
export type ValidationError = z.infer<typeof ValidationErrorSchema>

/**
 * PageContextV2 — rich client snapshot sent with every chat request.
 *
 * This replaces the pathname-only parser with a richer snapshot built from
 * Payload UI hooks and capped at `pageAwareness.maxContextBytes`.
 *
 * Collection rules on the client:
 * - Values of `password` fields, upload binaries, and any path in the policy's
 *   `excludeFields` are **never collected**.
 * - Rich text values are sent as a short plain-text excerpt (≤500 chars per field).
 * - Arrays and blocks are sent as counts plus the paths that changed.
 * - The snapshot is sent with every chat request and is debounced on focus changes.
 * - **Nothing is streamed in the background** — context only leaves the browser
 *   when the admin sends a message.
 */
export const PageContextV2 = z.object({
  version: z.literal(2),
  pathname: z.string().max(512),
  view: ViewTypeSchema,
  customView: z.string().max(64).optional(), // e.g. 'ai-review', 'bulk-editor', 'categories-hierarchy'
  collection: z.string().optional(),
  global: z.string().optional(),
  documentId: z.string().optional(),
  locale: z.string().optional(), // admin content locale (useLocale)
  // List view (from URL search params + useSelection)
  list: ListContextSchema.optional(),
  // Edit view (from useDocumentInfo + useForm/useAllFormFields)
  form: FormContextSchema.optional(),
  textSelection: z.string().max(2000).optional(), // highlighted text for "explain this"
  extensions: z.record(z.string(), z.unknown()).optional(), // from useCopilotPageContext
})

export type PageContextV2 = z.infer<typeof PageContextV2>

/**
 * Hydrated PageBrief emitted by resolvePageContext for inclusion in the system prompt.
 * This is a compact, token-budgeted (~1.5k tokens) summary of the page state.
 */
export interface PageBrief {
  /** Human-readable summary for the system prompt (Section 5) */
  summary: string
  /** Collection slug if on a collection page */
  collection?: string
  /** Global slug if on a global page */
  global?: string
  /** Document ID if editing a specific document */
  documentId?: string
  /** Document title if available */
  documentTitle?: string
  /** Current view type */
  view: ViewType
  /** Whether there are unsaved changes */
  hasUnsavedChanges: boolean
  /** Whether there are validation errors */
  hasValidationErrors: boolean
  /** Focused field path if set */
  focusedField?: string
  /** Field documentation for focused field and error fields */
  fieldDocs?: Record<string, string>
  /** Top knowledge chunks matching the admin path */
  relatedKnowledge?: Array<{ heading: string; content: string }>
}

/**
 * Truncates a PageContextV2 object to fit within the byte cap.
 * This is a best-effort truncation that removes the largest optional fields first.
 */
export function truncatePageContext(ctx: PageContextV2): PageContextV2 {
  let json = JSON.stringify(ctx)

  // If already under the limit, return as-is
  if (new TextEncoder().encode(json).length <= MAX_CONTEXT_BYTES) {
    return ctx
  }

  const truncated = { ...ctx }

  // Priority order for truncation (remove last item first if still too large):
  // 1. extensions
  // 2. form.dirtyFields (reduce to first 10)
  // 3. list.selectedIds (reduce to first 20)
  // 4. textSelection (truncate to 500 chars)
  // 5. form.validationErrors (reduce to first 10)

  // Step 1: Clear extensions
  if (truncated.extensions) {
    delete truncated.extensions
    json = JSON.stringify(truncated)
    if (new TextEncoder().encode(json).length <= MAX_CONTEXT_BYTES) {
      return truncated
    }
  }

  // Step 2: Reduce dirtyFields
  if (truncated.form?.dirtyFields && truncated.form.dirtyFields.length > 10) {
    truncated.form = { ...truncated.form, dirtyFields: truncated.form.dirtyFields.slice(0, 10) }
    json = JSON.stringify(truncated)
    if (new TextEncoder().encode(json).length <= MAX_CONTEXT_BYTES) {
      return truncated
    }
  }

  // Step 3: Reduce selectedIds
  if (truncated.list?.selectedIds && truncated.list.selectedIds.length > 20) {
    truncated.list = { ...truncated.list, selectedIds: truncated.list.selectedIds.slice(0, 20) }
    json = JSON.stringify(truncated)
    if (new TextEncoder().encode(json).length <= MAX_CONTEXT_BYTES) {
      return truncated
    }
  }

  // Step 4: Truncate textSelection
  if (truncated.textSelection && truncated.textSelection.length > 500) {
    truncated.textSelection = truncated.textSelection.slice(0, 500) + '…'
    json = JSON.stringify(truncated)
    if (new TextEncoder().encode(json).length <= MAX_CONTEXT_BYTES) {
      return truncated
    }
  }

  // Step 5: Reduce validationErrors
  if (truncated.form?.validationErrors && truncated.form.validationErrors.length > 10) {
    truncated.form = {
      ...truncated.form,
      validationErrors: truncated.form.validationErrors.slice(0, 10),
    }
    json = JSON.stringify(truncated)
    if (new TextEncoder().encode(json).length <= MAX_CONTEXT_BYTES) {
      return truncated
    }
  }

  // If still too large, clear form and list entirely
  if (truncated.form) {
    delete truncated.form
    json = JSON.stringify(truncated)
    if (new TextEncoder().encode(json).length <= MAX_CONTEXT_BYTES) {
      return truncated
    }
  }

  if (truncated.list) {
    delete truncated.list
  }

  return truncated
}
