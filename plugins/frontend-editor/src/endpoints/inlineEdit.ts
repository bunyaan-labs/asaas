import type { Endpoint, PayloadRequest } from 'payload'
import { getRoleChecksFromRequest } from '../auth/roleChecks'
import { isValidFieldPath, setNestedField } from '../utils/fieldPath'
import { sanitizeText } from '../utils/sanitize'
import { checkCsrf } from '../utils/csrf'
import { secureJsonResponse } from '../utils/responseHelpers'
import { MAX_CONTENT_LENGTH } from '../utils/constants'
import {
  findInlineEditPage,
  persistInlineBlockUpdate,
  resolveInlineEditTargetLocale,
} from '../utils/inlineEditPage'
import type { InlineEditRequestBody, ResolvedFrontendEditorConfig } from '../types'

// ── Body validation ──────────────────────────────────────────────────────────

interface ParsedBody {
  pageId: string
  blockId: string
  field: string
  value: string
  locale?: string
}

function parseBody(raw: unknown): { ok: true; data: ParsedBody } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object')
    return { ok: false, error: 'Request body must be a JSON object' }
  const b = raw as Record<string, unknown>

  if (typeof b.pageId !== 'string' || !b.pageId.trim())
    return { ok: false, error: 'pageId must be a non-empty string' }
  if (typeof b.blockId !== 'string' || !b.blockId.trim())
    return { ok: false, error: 'blockId must be a non-empty string' }
  if (typeof b.field !== 'string' || !b.field.trim())
    return { ok: false, error: 'field must be a non-empty string' }
  if (typeof b.value !== 'string') return { ok: false, error: 'value must be a string' }
  if (b.value.length > MAX_CONTENT_LENGTH)
    return { ok: false, error: `value exceeds maximum length of ${MAX_CONTENT_LENGTH} characters` }
  if (b.locale !== undefined && typeof b.locale !== 'string')
    return { ok: false, error: 'locale must be a string when provided' }

  return {
    ok: true,
    data: {
      pageId: b.pageId.trim(),
      blockId: b.blockId.trim(),
      field: b.field.trim(),
      value: b.value,
      locale: typeof b.locale === 'string' ? b.locale.trim() : undefined,
    },
  }
}

// ── Endpoint ─────────────────────────────────────────────────────────────────

/**
 * POST /api/inline-edit
 *
 * Updates a single text field inside a layout block on a page.
 * Reads all configuration (collection slugs, field names, role checks,
 * allowedFields, csrfProtection) from `req.payload.config.custom.frontendEditor`.
 */
export const inlineEditEndpoint: Endpoint = {
  path: '/inline-edit',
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

      // ── Parse + validate body ──────────────────────────────────────────────
      const rawBody = await req.json?.().catch(() => null)
      const parsed = parseBody(rawBody)
      if (!parsed.ok) {
        return secureJsonResponse({ error: parsed.error }, { status: 400 })
      }
      const { pageId, blockId, field, locale } = parsed.data
      // Use a typed intermediate to satisfy InlineEditRequestBody consumers
      const validatedBody: InlineEditRequestBody = parsed.data

      // ── Path safety check ──────────────────────────────────────────────────
      if (!isValidFieldPath(field)) {
        return secureJsonResponse({ error: `Invalid field path: "${field}"` }, { status: 400 })
      }

      // ── Resolve locale ─────────────────────────────────────────────────────
      const targetLocale = resolveInlineEditTargetLocale(req, locale)

      // ── Fetch current page ─────────────────────────────────────────────────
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

      // ── allowedFields check (optional) ────────────────────────────────────
      if (feConfig.allowedFields !== undefined) {
        const blockType = (block.blockType as string | undefined) ?? ''
        const allowed =
          typeof feConfig.allowedFields === 'function'
            ? feConfig.allowedFields(field, blockType)
            : feConfig.allowedFields.includes(field)
        if (!allowed) {
          return secureJsonResponse(
            { error: `Field '${field}' is not in the allowed fields list` },
            { status: 403 },
          )
        }
      }

      // ── Apply update ───────────────────────────────────────────────────────
      const updatedBlock = { ...block }
      // Sanitize the text value before persisting to prevent XSS payloads
      // from being stored in the database and later rendered unescaped.
      const safeValue =
        feConfig.sanitizeMode === 'none'
          ? validatedBody.value
          : sanitizeText(validatedBody.value, feConfig.sanitizeMode)
      setNestedField(updatedBlock, field, safeValue)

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
        pageId,
        blockId,
        field,
        value: safeValue,
        locale: targetLocale,
      })
    } catch (error: unknown) {
      req.payload.logger?.error?.(`[inline-edit] Error: ${String(error)}`)
      return secureJsonResponse({ error: 'An internal error occurred' }, { status: 500 })
    }
  },
}
