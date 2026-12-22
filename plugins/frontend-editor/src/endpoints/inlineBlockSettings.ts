import type { Endpoint, PayloadRequest, Field } from 'payload'
import { getRoleChecksFromRequest } from '../auth/roleChecks'
import { checkCsrf } from '../utils/csrf'
import { secureJsonResponse } from '../utils/responseHelpers'
import {
  findInlineEditPage,
  persistInlineBlockUpdate,
  resolveInlineEditTargetLocale,
} from '../utils/inlineEditPage'
import type { ResolvedFrontendEditorConfig, BlockFieldSchema, BlockSettingsSchema } from '../types'

// ── Field Type Filtering ─────────────────────────────────────────────────────

/** Field types that are excluded from block settings (edited inline or complex) */
const EXCLUDED_FIELD_TYPES = new Set([
  'text',
  'textarea',
  'richText',
  'upload',
  'code',
  'json',
  'email',
  'relationship',
  'array',
  'blocks',
  'tabs',
  'collapsible',
  'row',
  'point',
  'ui',
])

/** Field types we support in block settings */
const SUPPORTED_FIELD_TYPES = new Set(['select', 'checkbox', 'number', 'date', 'radio'])

/** Field names that indicate an EditableBackground field (edited directly on page) */
const EDITABLE_BACKGROUND_FIELD_NAMES = new Set([
  'background',
  'backgroundImage',
  'bgImage',
  'heroBackground',
  'sectionBackground',
])

/**
 * Attempts to extract a simple condition from a Payload admin.condition function.
 * Looks for patterns like: `siblingData?.fieldName === 'value'` or `siblingData?.fieldName !== false`
 * Returns null if the condition is too complex to parse.
 */
function extractConditionInfo(
  conditionFn: ((data: unknown, siblingData: unknown) => boolean) | undefined,
): { field: string; equals: unknown | unknown[] } | null {
  if (!conditionFn || typeof conditionFn !== 'function') return null

  const fnString = conditionFn.toString()

  // Pattern 1: siblingData?.fieldName === 'value' or siblingData?.fieldName === "value"
  const equalsMatch = fnString.match(/siblingData\??\.\s*(\w+)\s*===?\s*['"]([^'"]+)['"]/)
  if (equalsMatch) {
    return { field: equalsMatch[1], equals: equalsMatch[2] }
  }

  // Pattern 2: siblingData?.fieldName === true or siblingData?.fieldName === false
  const boolMatch = fnString.match(/siblingData\??\.\s*(\w+)\s*===?\s*(true|false)/)
  if (boolMatch) {
    return { field: boolMatch[1], equals: boolMatch[2] === 'true' }
  }

  // Pattern 3: siblingData?.fieldName !== false (means show when fieldName is truthy or undefined)
  const notFalseMatch = fnString.match(/siblingData\??\.\s*(\w+)\s*!==?\s*false/)
  if (notFalseMatch) {
    // This means "show unless explicitly false" - we'll represent as equals: [true, undefined, null]
    // For simplicity, we'll treat this as "not equals false"
    return { field: notFalseMatch[1], equals: ['__NOT_FALSE__'] }
  }

  // Pattern 4: siblingData?.type === 'reference' || siblingData?.type === 'custom' (multiple values)
  const multiMatch = fnString.match(
    /siblingData\??\.\s*(\w+)\s*===?\s*['"](\w+)['"]\s*\|\|\s*siblingData\??\.\s*\1\s*===?\s*['"](\w+)['"]/,
  )
  if (multiMatch) {
    return { field: multiMatch[1], equals: [multiMatch[2], multiMatch[3]] }
  }

  return null
}

/** Check if a group field is likely an EditableBackground field */
function isEditableBackgroundField(field: Field): boolean {
  if (!('name' in field) || typeof field.name !== 'string') return false

  // Check by field name
  if (EDITABLE_BACKGROUND_FIELD_NAMES.has(field.name)) return true

  // Check if it's a group with image/variant/fit subfields (EditableBackground pattern)
  if (field.type === 'group' && 'fields' in field && Array.isArray(field.fields)) {
    const subFieldNames = new Set(
      field.fields
        .filter((f): f is Field & { name: string } => 'name' in f && typeof f.name === 'string')
        .map((f) => f.name),
    )
    // EditableBackground typically has: image + (variant or fit)
    const hasImage = subFieldNames.has('image')
    const hasVariantOrFit = subFieldNames.has('variant') || subFieldNames.has('fit')
    if (hasImage && hasVariantOrFit) return true
  }

  return false
}

function isSelectField(
  field: Field,
): field is Field & { type: 'select'; options: Array<{ label: string; value: string } | string> } {
  return field.type === 'select' && 'options' in field && Array.isArray(field.options)
}

function isRadioField(
  field: Field,
): field is Field & { type: 'radio'; options: Array<{ label: string; value: string } | string> } {
  return field.type === 'radio' && 'options' in field && Array.isArray(field.options)
}

function normalizeOptions(
  options: Array<{ label: string | Record<string, string>; value: string } | string>,
): Array<{ label: string; value: string }> {
  return options.map((opt) => {
    if (typeof opt === 'string') {
      return { label: opt, value: opt }
    }
    // Handle localized label objects
    let labelText: string
    if (typeof opt.label === 'string') {
      labelText = opt.label
    } else if (opt.label && typeof opt.label === 'object') {
      const labelObj = opt.label as Record<string, string>
      labelText = labelObj.en || labelObj.ar || Object.values(labelObj)[0] || opt.value
    } else {
      labelText = opt.value
    }
    return { label: labelText, value: opt.value }
  })
}

/** Extracts editable fields from a block's field config, preserving group hierarchy */
function extractEditableFields(fields: Field[], prefix = ''): BlockFieldSchema[] {
  const result: BlockFieldSchema[] = []

  for (const field of fields) {
    if (!field || !('name' in field) || typeof field.name !== 'string') {
      // Handle unnamed fields like row, collapsible (flatten their children)
      if (field.type === 'row' || field.type === 'collapsible') {
        const nestedFields = 'fields' in field ? (field.fields as Field[]) : []
        result.push(...extractEditableFields(nestedFields, prefix))
      }
      continue
    }

    const fieldPath = prefix ? `${prefix}.${field.name}` : field.name

    // Skip EditableBackground fields (edited directly on the page)
    if (isEditableBackgroundField(field)) {
      continue
    }

    // Extract condition info from admin.condition if present
    const adminConfig =
      'admin' in field
        ? (field.admin as
            | { condition?: (data: unknown, siblingData: unknown) => boolean }
            | undefined)
        : undefined
    const conditionInfo = extractConditionInfo(adminConfig?.condition)

    // Handle groups - preserve hierarchy instead of flattening
    if (field.type === 'group' && 'fields' in field && Array.isArray(field.fields)) {
      const nestedFields = extractEditableFields(field.fields as Field[], fieldPath)

      // Only include the group if it has editable nested fields
      if (nestedFields.length > 0) {
        // Handle localized labels
        let labelText: string = field.name
        if (typeof field.label === 'string') {
          labelText = field.label
        } else if (field.label && typeof field.label === 'object') {
          const labelObj = field.label as Record<string, string>
          labelText = labelObj.en || labelObj.ar || Object.values(labelObj)[0] || field.name
        }

        const groupSchema: BlockFieldSchema = {
          name: fieldPath,
          type: 'group',
          label: labelText,
          fields: nestedFields,
        }

        // Add condition if present
        if (conditionInfo) {
          groupSchema.condition = conditionInfo
        }

        result.push(groupSchema)
      }
      continue
    }

    // For conditional text fields (like custom URL), include them in block settings
    // These are text inputs that only show based on another field's value
    if (field.type === 'text' && conditionInfo) {
      let labelText: string = field.name
      if (typeof field.label === 'string') {
        labelText = field.label
      } else if (field.label && typeof field.label === 'object') {
        const labelObj = field.label as Record<string, string>
        labelText = labelObj.en || labelObj.ar || Object.values(labelObj)[0] || field.name
      }

      result.push({
        name: fieldPath,
        type: 'text',
        label: labelText,
        required: 'required' in field ? Boolean(field.required) : false,
        condition: conditionInfo,
      })
      continue
    }

    // Skip other excluded types (text without condition, textarea, richText, etc.)
    if (EXCLUDED_FIELD_TYPES.has(field.type)) {
      continue
    }

    // Only include supported types
    if (!SUPPORTED_FIELD_TYPES.has(field.type)) {
      continue
    }

    // Handle localized labels - extract string from label object if needed
    let labelText: string = field.name
    if (typeof field.label === 'string') {
      labelText = field.label
    } else if (field.label && typeof field.label === 'object') {
      // Localized label object like {en: "...", ar: "..."}
      const labelObj = field.label as Record<string, string>
      // Prefer English, then first available, then fall back to field name
      labelText = labelObj.en || labelObj.ar || Object.values(labelObj)[0] || field.name
    }

    const schema: BlockFieldSchema = {
      name: fieldPath,
      type: field.type as BlockFieldSchema['type'],
      label: labelText,
      required: 'required' in field ? Boolean(field.required) : false,
      defaultValue: 'defaultValue' in field ? field.defaultValue : undefined,
    }

    // Add options for select/radio
    if (isSelectField(field)) {
      schema.options = normalizeOptions(field.options)
    } else if (isRadioField(field)) {
      schema.options = normalizeOptions(field.options)
    }

    // Add condition if present
    if (conditionInfo) {
      schema.condition = conditionInfo
    }

    result.push(schema)
  }

  return result
}

/** Recursively searches for a field by name through nested structures (tabs, groups, rows, collapsibles) */
function findFieldByName(fields: Field[], fieldName: string): Field | null {
  for (const field of fields) {
    // Check if this field has the name we're looking for
    if ('name' in field && field.name === fieldName) {
      return field
    }

    // Search inside tabs
    if (field.type === 'tabs' && 'tabs' in field && Array.isArray(field.tabs)) {
      for (const tab of field.tabs) {
        if ('fields' in tab && Array.isArray(tab.fields)) {
          const found = findFieldByName(tab.fields as Field[], fieldName)
          if (found) return found
        }
      }
    }

    // Search inside groups
    if (field.type === 'group' && 'fields' in field && Array.isArray(field.fields)) {
      const found = findFieldByName(field.fields as Field[], fieldName)
      if (found) return found
    }

    // Search inside rows
    if (field.type === 'row' && 'fields' in field && Array.isArray(field.fields)) {
      const found = findFieldByName(field.fields as Field[], fieldName)
      if (found) return found
    }

    // Search inside collapsibles
    if (field.type === 'collapsible' && 'fields' in field && Array.isArray(field.fields)) {
      const found = findFieldByName(field.fields as Field[], fieldName)
      if (found) return found
    }
  }

  return null
}

/** Gets the block config from the collection schema */
function getBlockConfig(
  req: PayloadRequest,
  collectionSlug: string,
  layoutField: string,
  blockType: string,
): Field[] | null {
  const collection = req.payload.config?.collections?.find((c) => c.slug === collectionSlug)
  if (!collection) return null

  // Find the layout field (may be nested inside tabs, groups, etc.)
  const layoutFieldConfig = findFieldByName(collection.fields, layoutField) as
    | (Field & { type: 'blocks'; blocks?: Array<{ slug: string; fields: Field[] }> })
    | undefined

  if (!layoutFieldConfig || layoutFieldConfig.type !== 'blocks' || !layoutFieldConfig.blocks) {
    return null
  }

  // Find the block type
  const blockConfig = layoutFieldConfig.blocks.find((b) => b.slug === blockType)
  return blockConfig?.fields ?? null
}

/** Gets the value of a nested field from an object */
function getNestedValue(obj: Record<string, unknown>, path: string): unknown {
  const parts = path.split('.')
  let current: unknown = obj
  for (const part of parts) {
    if (current == null || typeof current !== 'object') return undefined
    current = (current as Record<string, unknown>)[part]
  }
  return current
}

/** Sets a nested field value on an object (mutates) */
function setNestedValue(obj: Record<string, unknown>, path: string, value: unknown): void {
  const parts = path.split('.')
  let current: Record<string, unknown> = obj
  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i]
    if (current[part] == null || typeof current[part] !== 'object') {
      current[part] = {}
    }
    current = current[part] as Record<string, unknown>
  }
  current[parts[parts.length - 1]] = value
}

// ── GET Handler ──────────────────────────────────────────────────────────────

async function handleGet(
  req: PayloadRequest,
  feConfig: ResolvedFrontendEditorConfig,
): Promise<Response> {
  const url = new URL(req.url || '', 'http://localhost')
  const pageId = url.searchParams.get('pageId')
  const blockId = url.searchParams.get('blockId')
  const locale = url.searchParams.get('locale') || undefined

  if (!pageId || !blockId) {
    return secureJsonResponse(
      { success: false, error: 'pageId and blockId are required' },
      { status: 400 },
    )
  }

  const targetLocale = resolveInlineEditTargetLocale(req, locale)
  const page = await findInlineEditPage(req, feConfig, pageId, targetLocale)

  if (!page) {
    return secureJsonResponse({ success: false, error: 'Page not found' }, { status: 404 })
  }

  const layout = page[feConfig.fields.layout]
  if (!Array.isArray(layout)) {
    return secureJsonResponse(
      { success: false, error: `Page has no '${feConfig.fields.layout}' field` },
      { status: 404 },
    )
  }

  const block = layout.find((b) => (b as { id?: string }).id === blockId) as
    | Record<string, unknown>
    | undefined
  if (!block) {
    return secureJsonResponse(
      { success: false, error: `Block '${blockId}' not found` },
      { status: 404 },
    )
  }

  const blockType = block.blockType as string | undefined
  if (!blockType) {
    return secureJsonResponse({ success: false, error: 'Block has no blockType' }, { status: 400 })
  }

  // Get block field config
  const blockFields = getBlockConfig(
    req,
    feConfig.collections.pages,
    feConfig.fields.layout,
    blockType,
  )

  if (!blockFields) {
    return secureJsonResponse(
      { success: false, error: `Block type '${blockType}' not found in schema` },
      { status: 404 },
    )
  }

  // Extract editable fields
  const editableFields = extractEditableFields(blockFields)

  // Get current values (including nested group fields)
  const values: Record<string, unknown> = {}
  const blockData = block // capture in local const to satisfy TS

  function collectValues(fields: BlockFieldSchema[]) {
    for (const field of fields) {
      if (field.type === 'group' && field.fields) {
        // Recursively collect values from group fields
        collectValues(field.fields)
      } else {
        values[field.name] = getNestedValue(blockData, field.name)
      }
    }
  }
  collectValues(editableFields)

  const schema: BlockSettingsSchema = {
    blockType,
    blockId,
    fields: editableFields,
  }

  return secureJsonResponse({
    success: true,
    schema,
    values,
  })
}

// ── POST Handler ─────────────────────────────────────────────────────────────

interface ParsedPostBody {
  pageId: string
  blockId: string
  locale?: string
  values: Record<string, unknown>
}

function parsePostBody(
  raw: unknown,
): { ok: true; data: ParsedPostBody } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object')
    return { ok: false, error: 'Request body must be a JSON object' }
  const b = raw as Record<string, unknown>

  if (typeof b.pageId !== 'string' || !b.pageId.trim())
    return { ok: false, error: 'pageId must be a non-empty string' }
  if (typeof b.blockId !== 'string' || !b.blockId.trim())
    return { ok: false, error: 'blockId must be a non-empty string' }
  if (b.locale !== undefined && typeof b.locale !== 'string')
    return { ok: false, error: 'locale must be a string when provided' }
  if (!b.values || typeof b.values !== 'object' || Array.isArray(b.values))
    return { ok: false, error: 'values must be an object' }

  return {
    ok: true,
    data: {
      pageId: b.pageId.trim(),
      blockId: b.blockId.trim(),
      locale: typeof b.locale === 'string' ? b.locale.trim() : undefined,
      values: b.values as Record<string, unknown>,
    },
  }
}

async function handlePost(
  req: PayloadRequest,
  feConfig: ResolvedFrontendEditorConfig,
): Promise<Response> {
  // ── CSRF check (optional) ──────────────────────────────────────────────────
  if (feConfig.csrfProtection && !checkCsrf(req)) {
    return secureJsonResponse(
      { success: false, error: 'Invalid or missing CSRF token' },
      { status: 403 },
    )
  }

  // ── Rate limiting (optional) ───────────────────────────────────────────────
  if (feConfig.rateLimiter && !feConfig.rateLimiter.check(String(req.user?.id))) {
    return secureJsonResponse(
      { success: false, error: 'Too many requests — please wait before trying again' },
      { status: 429 },
    )
  }

  // ── Parse + validate body ──────────────────────────────────────────────────
  const rawBody = await req.json?.().catch(() => null)
  const parsed = parsePostBody(rawBody)
  if (!parsed.ok) {
    return secureJsonResponse({ success: false, error: parsed.error }, { status: 400 })
  }
  const { pageId, blockId, locale, values } = parsed.data

  const targetLocale = resolveInlineEditTargetLocale(req, locale)
  const page = await findInlineEditPage(req, feConfig, pageId, targetLocale)

  if (!page) {
    return secureJsonResponse({ success: false, error: 'Page not found' }, { status: 404 })
  }

  const layout = page[feConfig.fields.layout]
  if (!Array.isArray(layout)) {
    return secureJsonResponse(
      { success: false, error: `Page has no '${feConfig.fields.layout}' field` },
      { status: 404 },
    )
  }

  const blockIndex = layout.findIndex((b) => (b as { id?: string }).id === blockId)
  if (blockIndex === -1) {
    return secureJsonResponse(
      { success: false, error: `Block '${blockId}' not found` },
      { status: 404 },
    )
  }

  const block = layout[blockIndex] as Record<string, unknown>
  const blockType = block.blockType as string | undefined
  if (!blockType) {
    return secureJsonResponse({ success: false, error: 'Block has no blockType' }, { status: 400 })
  }

  // Get block field config for validation
  const blockFields = getBlockConfig(
    req,
    feConfig.collections.pages,
    feConfig.fields.layout,
    blockType,
  )

  if (!blockFields) {
    return secureJsonResponse(
      { success: false, error: `Block type '${blockType}' not found in schema` },
      { status: 404 },
    )
  }

  // Extract editable fields to validate against
  const editableFields = extractEditableFields(blockFields)

  // Build a flat map of all editable field names (including nested) and their schemas
  const fieldSchemaMap = new Map<string, BlockFieldSchema>()
  function buildFieldMap(fields: BlockFieldSchema[]) {
    for (const field of fields) {
      if (field.type === 'group' && field.fields) {
        buildFieldMap(field.fields)
      } else {
        fieldSchemaMap.set(field.name, field)
      }
    }
  }
  buildFieldMap(editableFields)

  const allowedFieldNames = new Set(fieldSchemaMap.keys())

  // Validate and apply updates
  const validationErrors: Array<{ field: string; message: string }> = []
  const updatedBlock = { ...block }

  for (const [fieldName, fieldValue] of Object.entries(values)) {
    // Only allow updating fields that are in our editable schema
    if (!allowedFieldNames.has(fieldName)) {
      validationErrors.push({
        field: fieldName,
        message: `Field '${fieldName}' is not editable`,
      })
      continue
    }

    // Basic type validation
    const fieldSchema = fieldSchemaMap.get(fieldName)
    if (fieldSchema) {
      if (
        fieldSchema.required &&
        (fieldValue === null || fieldValue === undefined || fieldValue === '')
      ) {
        validationErrors.push({
          field: fieldName,
          message: `Field '${fieldName}' is required`,
        })
        continue
      }

      // Type-specific validation
      if (
        fieldSchema.type === 'number' &&
        fieldValue !== null &&
        fieldValue !== undefined &&
        fieldValue !== ''
      ) {
        const num = Number(fieldValue)
        if (isNaN(num)) {
          validationErrors.push({
            field: fieldName,
            message: `Field '${fieldName}' must be a valid number`,
          })
          continue
        }
      }

      if (fieldSchema.type === 'checkbox' && fieldValue !== null && fieldValue !== undefined) {
        if (typeof fieldValue !== 'boolean') {
          validationErrors.push({
            field: fieldName,
            message: `Field '${fieldName}' must be a boolean`,
          })
          continue
        }
      }

      if ((fieldSchema.type === 'select' || fieldSchema.type === 'radio') && fieldSchema.options) {
        const validValues = fieldSchema.options.map((o) => o.value)
        if (
          fieldValue !== null &&
          fieldValue !== undefined &&
          fieldValue !== '' &&
          !validValues.includes(String(fieldValue))
        ) {
          validationErrors.push({
            field: fieldName,
            message: `Field '${fieldName}' has an invalid value`,
          })
          continue
        }
      }
    }

    // Apply the update
    setNestedValue(updatedBlock, fieldName, fieldValue)
  }

  if (validationErrors.length > 0) {
    return secureJsonResponse(
      { success: false, error: 'Validation failed', validationErrors },
      { status: 400 },
    )
  }

  // Update the layout
  const updatedLayout = [...layout]
  updatedLayout[blockIndex] = updatedBlock

  await persistInlineBlockUpdate({
    req,
    feConfig,
    page,
    pageId,
    targetLocale,
    updatedLayout,
  })

  return secureJsonResponse({
    success: true,
    message: 'Block settings updated successfully',
  })
}

// ── Endpoint ─────────────────────────────────────────────────────────────────

/**
 * GET /api/inline-block-settings
 *
 * Fetch the editable fields schema and current values for a block
 */
export const inlineBlockSettingsEndpoint: Endpoint = {
  path: '/inline-block-settings',
  method: 'get',
  handler: async (req: PayloadRequest): Promise<Response> => {
    try {
      // ── Auth ───────────────────────────────────────────────────────────────
      if (!req.user) {
        return secureJsonResponse({ success: false, error: 'Unauthorized' }, { status: 401 })
      }

      const { isAdmin, isEditor } = getRoleChecksFromRequest(req)
      if (!isAdmin(req.user) && !isEditor(req.user)) {
        return secureJsonResponse({ success: false, error: 'Forbidden' }, { status: 403 })
      }

      // ── Resolve plugin config ──────────────────────────────────────────────
      const feConfig = (req.payload.config.custom?.frontendEditor as
        | ResolvedFrontendEditorConfig
        | undefined) ?? {
        collections: { pages: 'pages', media: 'media' },
        fields: { layout: 'layout' },
        roleChecks: { isAdmin: () => false, isEditor: () => false },
        csrfProtection: false,
        allowedFields: undefined,
        rateLimiter: undefined,
        sanitizeMode: 'stripHtml' as const,
      }

      return handleGet(req, feConfig)
    } catch (error: unknown) {
      req.payload.logger?.error?.(`[inline-block-settings GET] Error: ${String(error)}`)
      return secureJsonResponse(
        { success: false, error: 'An internal error occurred' },
        { status: 500 },
      )
    }
  },
}

/**
 * POST /api/inline-block-settings
 *
 * Update block field values
 */
export const inlineBlockSettingsPostEndpoint: Endpoint = {
  path: '/inline-block-settings',
  method: 'post',
  handler: async (req: PayloadRequest): Promise<Response> => {
    try {
      // ── Auth ───────────────────────────────────────────────────────────────
      if (!req.user) {
        return secureJsonResponse({ success: false, error: 'Unauthorized' }, { status: 401 })
      }

      const { isAdmin, isEditor } = getRoleChecksFromRequest(req)
      if (!isAdmin(req.user) && !isEditor(req.user)) {
        return secureJsonResponse({ success: false, error: 'Forbidden' }, { status: 403 })
      }

      // ── Resolve plugin config ──────────────────────────────────────────────
      const feConfig = (req.payload.config.custom?.frontendEditor as
        | ResolvedFrontendEditorConfig
        | undefined) ?? {
        collections: { pages: 'pages', media: 'media' },
        fields: { layout: 'layout' },
        roleChecks: { isAdmin: () => false, isEditor: () => false },
        csrfProtection: false,
        allowedFields: undefined,
        rateLimiter: undefined,
        sanitizeMode: 'stripHtml' as const,
      }

      return handlePost(req, feConfig)
    } catch (error: unknown) {
      req.payload.logger?.error?.(`[inline-block-settings POST] Error: ${String(error)}`)
      return secureJsonResponse(
        { success: false, error: 'An internal error occurred' },
        { status: 500 },
      )
    }
  },
}
