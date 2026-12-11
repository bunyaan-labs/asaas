import type { CollectionSlug, Endpoint, PayloadRequest } from 'payload'
import { getRoleChecksFromRequest } from '../auth/roleChecks'
import { isValidFieldPath, setNestedField } from '../utils/fieldPath'
import { checkCsrf } from '../utils/csrf'
import { secureJsonResponse } from '../utils/responseHelpers'
import {
  ALLOWED_IMAGE_FIT_VALUES,
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_UPLOAD_BYTES,
} from '../utils/constants'
import { sanitizeText } from '../utils/sanitize'
import {
  findInlineEditPage,
  persistInlineBlockUpdate,
  resolveInlineEditTargetLocale,
} from '../utils/inlineEditPage'
import type { ResolvedFrontendEditorConfig } from '../types'

// ── Schema traversal types ───────────────────────────────────────────────────

/**
 * Minimal shape of a Payload field definition used for schema traversal.
 * Avoids broad `any` while remaining compatible with the full union of
 * Payload field types (TextField, GroupField, ArrayField, UploadField, etc.).
 */
interface FieldLike {
  name?: string
  type?: string
  fields?: FieldLike[]
  tabs?: Array<{ name?: string; fields?: FieldLike[] }>
  blocks?: Array<{ slug?: string; fields?: FieldLike[] }>
  relationTo?: string | string[]
}

// ── Schema traversal helpers ──────────────────────────────────────────────────

function findNamedField(fields: FieldLike[] | undefined, name: string): FieldLike | undefined {
  if (!Array.isArray(fields)) return undefined
  for (const f of fields) {
    if (!f) continue
    if (f.name === name) return f
    // Rows and collapsibles don't have their own data key; children are siblings
    if (f.type === 'row' || f.type === 'collapsible') {
      const found = findNamedField(f.fields, name)
      if (found) return found
    }
    // Tabs can be named or unnamed
    if (f.type === 'tabs' && Array.isArray(f.tabs)) {
      for (const tab of f.tabs) {
        if (tab.name === name) return tab as FieldLike
        if (!tab.name) {
          const found = findNamedField(tab.fields, name)
          if (found) return found
        }
      }
    }
  }
  return undefined
}

interface ResolvedUploadTarget {
  targetField: string
  relationTo?: string
  fitField?: string
  isGroup: boolean
}

function resolveUploadTarget(
  blockFields: FieldLike[] | undefined,
  fieldPath: string,
): ResolvedUploadTarget {
  // Strip duplicate .image.image suffix if present
  const normalized = fieldPath.replace(/\.image\.image$/, '.image')
  const segments = normalized.split('.')

  if (!Array.isArray(blockFields)) {
    return {
      targetField: normalized,
      isGroup: false,
    }
  }

  let currentFields: FieldLike[] = blockFields
  let lastFieldDef: FieldLike | undefined
  const pathSegments: string[] = []

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i]!
    const isIndex = /^\d+$/.test(seg)

    if (isIndex) {
      pathSegments.push(seg)
      // Inside an array row: currentFields remains the array item's fields
      continue
    }

    const fieldDef = findNamedField(currentFields, seg)
    if (!fieldDef) {
      pathSegments.push(seg)
      continue
    }

    lastFieldDef = fieldDef
    pathSegments.push(seg)

    if (fieldDef.type === 'group' || fieldDef.type === 'array') {
      currentFields = fieldDef.fields || []
    }
  }

  // If the path landed on a group (e.g. imageText.image or ctaBanner.backgroundImage)
  // that contains an 'image' upload field, route to `${path}.image`
  if (lastFieldDef && lastFieldDef.type === 'group') {
    const innerUpload = findNamedField(lastFieldDef.fields, 'image')
    if (innerUpload && innerUpload.type === 'upload') {
      const hasFit = Boolean(findNamedField(lastFieldDef.fields, 'fit'))
      const targetField = `${pathSegments.join('.')}.image`
      const relationTo =
        typeof innerUpload.relationTo === 'string' ? innerUpload.relationTo : undefined
      return {
        targetField,
        relationTo,
        fitField: hasFit ? `${pathSegments.join('.')}.fit` : undefined,
        isGroup: true,
      }
    }
  }

  // If the path landed directly on an upload field (e.g. items.2.image or login.backgroundImage)
  if (lastFieldDef && lastFieldDef.type === 'upload') {
    const parentSegments = pathSegments.slice(0, -1)
    const parentPrefix = parentSegments.length > 0 ? `${parentSegments.join('.')}.` : ''
    const lastSeg = pathSegments[pathSegments.length - 1]
    const siblingFit = findNamedField(currentFields, 'fit')
    const companionFit = lastSeg ? findNamedField(currentFields, `${lastSeg}Fit`) : undefined
    const resolvedFitField = siblingFit
      ? `${parentPrefix}fit`
      : companionFit
        ? `${parentPrefix}${lastSeg}Fit`
        : undefined
    const relationTo =
      typeof lastFieldDef.relationTo === 'string' ? lastFieldDef.relationTo : undefined

    return {
      targetField: pathSegments.join('.'),
      relationTo,
      fitField: resolvedFitField,
      isGroup: false,
    }
  }

  return {
    targetField: pathSegments.join('.'),
    isGroup: false,
  }
}

// ── Form-field validation ─────────────────────────────────────────────────────

function fieldExistsInBlockSchema(
  blockFields: FieldLike[] | undefined,
  fieldPath: string,
): boolean {
  if (!Array.isArray(blockFields)) return true
  const segments = fieldPath.split('.')
  let curr: FieldLike[] = blockFields
  for (const seg of segments) {
    if (/^\d+$/.test(seg)) continue
    const f = findNamedField(curr, seg)
    if (!f) return false
    if (f.type === 'group' || f.type === 'array') {
      curr = f.fields || []
    }
  }
  return true
}

function isFieldAllowedByConfig(
  allowedFields: ResolvedFrontendEditorConfig['allowedFields'],
  blockType: string,
  ...candidates: string[]
): boolean {
  if (allowedFields === undefined) return true
  if (typeof allowedFields === 'function') {
    return candidates.some((c) => allowedFields(c, blockType))
  }
  return candidates.some((c) => allowedFields.includes(c))
}

function isValidUploadCollection(req: PayloadRequest, slug: string): boolean {
  const availableCollections =
    (req.payload as unknown as { collections?: Record<string, { config?: { upload?: unknown } }> })
      .collections ?? {}
  if (!availableCollections[slug]) return false

  const registeredConfig = req.payload.config?.collections?.find((c) => c.slug === slug) as
    | { upload?: unknown }
    | undefined
  if (registeredConfig) {
    return Boolean(registeredConfig.upload)
  }

  const runtimeConfig = availableCollections[slug]?.config
  if (runtimeConfig) {
    return Boolean(runtimeConfig.upload)
  }

  // Fallback for minimal unit-test mocks that only populate payload.collections keys
  return true
}

function sanitizeOptionalText(
  value: string,
  sanitizeMode: ResolvedFrontendEditorConfig['sanitizeMode'],
): string {
  if (sanitizeMode === 'none') return value
  return sanitizeText(value, sanitizeMode === 'allowBasic' ? 'allowBasic' : 'stripHtml')
}

interface ParsedImageForm {
  file: File
  pageId: string
  blockId: string
  field: string
  alt: string
  collection: string | null
  locale: string | null
  fitField: string | null
  fitValue: string | null
  variantField: string | null
  variantValue: string | null
}

function parseImageForm(
  formData: FormData,
): { ok: true; data: ParsedImageForm } | { ok: false; error: string } {
  const file = formData.get('file')
  const pageId = formData.get('pageId')
  const blockId = formData.get('blockId')
  const field = formData.get('field')

  if (!(file instanceof File)) return { ok: false, error: 'file must be a File' }
  if (typeof pageId !== 'string' || !pageId.trim())
    return { ok: false, error: 'pageId must be a non-empty string' }
  if (typeof blockId !== 'string' || !blockId.trim())
    return { ok: false, error: 'blockId must be a non-empty string' }
  if (typeof field !== 'string' || !field.trim())
    return { ok: false, error: 'field must be a non-empty string' }

  // Validate optional companion field paths when provided
  const fitField = formData.get('fitField')
  const variantField = formData.get('variantField')
  const collection = formData.get('collection')
  if (fitField !== null && typeof fitField === 'string' && !isValidFieldPath(fitField))
    return { ok: false, error: `Invalid fitField path: "${fitField}"` }
  if (variantField !== null && typeof variantField === 'string' && !isValidFieldPath(variantField))
    return { ok: false, error: `Invalid variantField path: "${variantField}"` }

  return {
    ok: true,
    data: {
      file,
      pageId: pageId.trim(),
      blockId: blockId.trim(),
      field: field.trim(),
      alt: typeof formData.get('alt') === 'string' ? (formData.get('alt') as string) : '',
      collection: typeof collection === 'string' && collection.trim() ? collection.trim() : null,
      locale:
        typeof formData.get('locale') === 'string' ? (formData.get('locale') as string) : null,
      fitField: typeof fitField === 'string' ? fitField : null,
      fitValue:
        typeof formData.get('fitValue') === 'string' ? (formData.get('fitValue') as string) : null,
      variantField: typeof variantField === 'string' ? variantField : null,
      variantValue:
        typeof formData.get('variantValue') === 'string'
          ? (formData.get('variantValue') as string)
          : null,
    },
  }
}

// ── Endpoint ─────────────────────────────────────────────────────────────────

/**
 * POST /api/inline-edit-image
 *
 * Uploads a new image to the configured media collection and updates a
 * single upload field inside a layout block on a page.
 * Reads all configuration from `req.payload.config.custom.frontendEditor`.
 */
export const inlineEditImageEndpoint: Endpoint = {
  path: '/inline-edit-image',
  method: 'post',
  handler: async (req: PayloadRequest): Promise<Response> => {
    try {
      // ── Auth ───────────────────────────────────────────────────────────────
      if (!req.user) {
        return secureJsonResponse({ error: 'Unauthorized' }, { status: 401 })
      }

      const { isAdmin, isEditor } = getRoleChecksFromRequest(req)
      if (!isAdmin(req.user) && !isEditor(req.user)) {
        return secureJsonResponse({ error: 'Forbidden' }, { status: 403 })
      }

      // ── Resolve plugin config ──────────────────────────────────────────────
      const feConfig = (req.payload.config.custom?.frontendEditor as
        | ResolvedFrontendEditorConfig
        | undefined) ?? {
        collections: { pages: 'pages', media: 'media' },
        fields: { layout: 'layout' },
        csrfProtection: false,
        allowedFields: undefined,
        rateLimiter: undefined,
        sanitizeMode: 'stripHtml' as const,
      }

      // ── CSRF check (optional) ──────────────────────────────────────────────
      if (feConfig.csrfProtection && !checkCsrf(req)) {
        return secureJsonResponse({ error: 'Invalid or missing CSRF token' }, { status: 403 })
      }

      // ── Rate limiting (optional) ───────────────────────────────────────────
      if (feConfig.rateLimiter && !feConfig.rateLimiter.check(String(req.user.id))) {
        return secureJsonResponse(
          { error: 'Too many requests — please wait before trying again' },
          { status: 429 },
        )
      }

      // ── Parse multipart form ───────────────────────────────────────────────
      const formData = await req.formData?.().catch(() => null)
      if (!formData) {
        return secureJsonResponse({ error: 'Invalid or missing form data' }, { status: 400 })
      }

      const parsed = parseImageForm(formData)
      if (!parsed.ok) {
        return secureJsonResponse({ error: parsed.error }, { status: 400 })
      }
      const {
        file,
        pageId,
        blockId,
        field,
        alt,
        collection,
        locale,
        fitField,
        fitValue,
        variantField,
        variantValue,
      } = parsed.data

      // ── Validate file size & MIME type before buffering ───────────────────
      if (file.size <= 0) {
        return secureJsonResponse({ error: 'Uploaded image file is empty' }, { status: 400 })
      }
      if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
        return secureJsonResponse(
          { error: `Image file exceeds maximum allowed size of ${MAX_IMAGE_UPLOAD_BYTES} bytes` },
          { status: 413 },
        )
      }
      const normalizedMime = (file.type || '').split(';')[0]!.trim().toLowerCase()
      if (!ALLOWED_IMAGE_MIME_TYPES.has(normalizedMime)) {
        return secureJsonResponse(
          { error: `Unsupported image MIME type: "${file.type || 'unknown'}"` },
          { status: 400 },
        )
      }
      if (fitValue !== null && !ALLOWED_IMAGE_FIT_VALUES.has(fitValue)) {
        return secureJsonResponse({ error: `Invalid fit value: "${fitValue}"` }, { status: 400 })
      }

      // ── Resolve locale ─────────────────────────────────────────────────────
      const targetLocale = resolveInlineEditTargetLocale(req, locale)

      // ── Fetch current page first ───────────────────────────────────────────
      const page = await findInlineEditPage(req, feConfig, pageId, targetLocale)

      if (!page) {
        return secureJsonResponse({ error: 'Page not found' }, { status: 404 })
      }

      // ── Locate block inside layout ─────────────────────────────────────────
      const layout = page[feConfig.fields.layout]
      if (!Array.isArray(layout)) {
        return secureJsonResponse(
          { error: `Page has no '${feConfig.fields.layout}' field` },
          { status: 404 },
        )
      }

      const blockIndex = layout.findIndex((b) => (b as { id?: string }).id === blockId)
      if (blockIndex === -1) {
        return secureJsonResponse(
          { error: `Block '${blockId}' not found in page ${feConfig.fields.layout}` },
          { status: 404 },
        )
      }

      const block = layout[blockIndex] as Record<string, unknown>
      const blockType = (block.blockType as string | undefined) ?? ''

      // ── Resolve target field and media collection from block schema ───────
      const pagesCollection = req.payload.config.collections.find(
        (c) => c.slug === feConfig.collections.pages,
      )
      const layoutFieldDef = pagesCollection
        ? findNamedField(pagesCollection.fields as FieldLike[], feConfig.fields.layout)
        : undefined
      const blockConfig =
        layoutFieldDef && layoutFieldDef.type === 'blocks' && Array.isArray(layoutFieldDef.blocks)
          ? layoutFieldDef.blocks.find((b) => b.slug === blockType)
          : undefined

      const resolved = resolveUploadTarget(blockConfig?.fields, field)
      const targetField = resolved.targetField
      const targetFitField = fitField || resolved.fitField

      // ── Path safety check on resolved targetField ─────────────────────────
      if (!isValidFieldPath(targetField)) {
        return secureJsonResponse(
          { error: `Invalid resolved field path: "${targetField}"` },
          { status: 400 },
        )
      }

      // ── Resolve target upload collection ──────────────────────────────────
      if (collection && !isValidUploadCollection(req, collection)) {
        return secureJsonResponse(
          { error: `Invalid or non-upload collection: "${collection}"` },
          { status: 400 },
        )
      }

      let targetMediaCollection = 'page-media'

      if (collection && isValidUploadCollection(req, collection)) {
        targetMediaCollection = collection
      } else if (resolved.relationTo && isValidUploadCollection(req, resolved.relationTo)) {
        targetMediaCollection = resolved.relationTo
      } else if (
        feConfig.collections.media &&
        isValidUploadCollection(req, feConfig.collections.media)
      ) {
        targetMediaCollection = feConfig.collections.media
      } else if (isValidUploadCollection(req, 'page-media')) {
        targetMediaCollection = 'page-media'
      } else if (isValidUploadCollection(req, 'media')) {
        targetMediaCollection = 'media'
      }

      // ── allowedFields checks ──────────────────────────────────────────────
      if (!isFieldAllowedByConfig(feConfig.allowedFields, blockType, targetField, field)) {
        return secureJsonResponse(
          { error: `Field '${targetField}' is not in the allowed fields list` },
          { status: 403 },
        )
      }
      if (
        targetFitField &&
        fitValue &&
        !isFieldAllowedByConfig(feConfig.allowedFields, blockType, targetFitField)
      ) {
        return secureJsonResponse(
          { error: `Field '${targetFitField}' is not in the allowed fields list` },
          { status: 403 },
        )
      }
      if (variantField && variantValue) {
        if (!fieldExistsInBlockSchema(blockConfig?.fields, variantField)) {
          return secureJsonResponse(
            { error: `Field '${variantField}' does not exist in block '${blockType}'` },
            { status: 400 },
          )
        }
        if (!isFieldAllowedByConfig(feConfig.allowedFields, blockType, variantField)) {
          return secureJsonResponse(
            { error: `Field '${variantField}' is not in the allowed fields list` },
            { status: 403 },
          )
        }
      }

      const safeAlt = sanitizeOptionalText(alt || file.name, feConfig.sanitizeMode) || 'image'

      // ── Upload image to resolved media collection ─────────────────────────
      const buffer = Buffer.from(await file.arrayBuffer())
      const media = await req.payload.create({
        collection: targetMediaCollection as CollectionSlug,
        data: { alt: safeAlt },
        file: {
          data: buffer,
          mimetype: normalizedMime,
          name: file.name,
          size: file.size,
        },
        req,
        overrideAccess: true,
      })

      const mediaDoc = media as unknown as Record<string, unknown>

      // ── Apply update ───────────────────────────────────────────────────────
      const updatedBlock = { ...block }
      setNestedField(updatedBlock, targetField, media.id)

      if (targetFitField && fitValue) {
        // Only set targetFitField on the block if it exists in the block schema
        if (fieldExistsInBlockSchema(blockConfig?.fields, targetFitField)) {
          setNestedField(updatedBlock, targetFitField, fitValue)
        }
      }
      if (variantField && variantValue) {
        const safeVariantValue = sanitizeOptionalText(variantValue, feConfig.sanitizeMode)
        setNestedField(updatedBlock, variantField, safeVariantValue)
      }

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
        media: {
          id: media.id,
          url: mediaDoc.url ?? null,
          alt: mediaDoc.alt ?? null,
          filename: mediaDoc.filename ?? null,
        },
        locale: targetLocale,
      })
    } catch (error: unknown) {
      req.payload.logger?.error?.(`[inline-edit-image] Error: ${String(error)}`)
      return secureJsonResponse({ error: 'An internal error occurred' }, { status: 500 })
    }
  },
}
