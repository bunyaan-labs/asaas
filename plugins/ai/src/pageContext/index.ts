// PageContext module barrel export
// This module provides deep page awareness for the AI copilot.

// Schema types and utilities
export {
  PageContextV2,
  ListContextSchema,
  FormContextSchema,
  ViewTypeSchema,
  DirtyFieldSchema,
  ValidationErrorSchema,
  truncatePageContext,
  MAX_CONTEXT_BYTES,
  MAX_RICHTEXT_EXCERPT,
  MAX_DIRTY_FIELDS,
  MAX_VALIDATION_ERRORS,
  MAX_SELECTED_IDS,
} from './schema'

export type {
  ViewType,
  ListContext,
  FormContext,
  DirtyField,
  ValidationError,
  PageBrief,
} from './schema'

// Field documentation service
export {
  explainField,
  formatFieldExplanation,
} from './fieldDocs'

export type { FieldExplanation } from './fieldDocs'

// Server-side resolution service
export {
  resolvePageContext,
  buildLegacyBrief,
} from './resolvePageContext.service'
