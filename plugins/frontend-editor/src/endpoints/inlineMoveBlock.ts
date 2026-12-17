import type { Endpoint, PayloadRequest } from 'payload'
import { getRoleChecksFromRequest } from '../auth/roleChecks'
import { checkCsrf } from '../utils/csrf'
import { secureJsonResponse } from '../utils/responseHelpers'
import {
  findInlineEditPage,
  persistInlineBlockUpdate,
  resolveInlineEditTargetLocale,
} from '../utils/inlineEditPage'
import type { InlineMoveBlockRequestBody, ResolvedFrontendEditorConfig } from '../types'

// ── Body validation ──────────────────────────────────────────────────────────

interface ParsedBody {
  pageId: string
  blockId: string
  direction: 'up' | 'down'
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
  if (b.direction !== 'up' && b.direction !== 'down')
    return { ok: false, error: "direction must be 'up' or 'down'" }
  if (b.locale !== undefined && typeof b.locale !== 'string')
    return { ok: false, error: 'locale must be a string when provided' }

  return {
    ok: true,
    data: {
      pageId: b.pageId.trim(),
      blockId: b.blockId.trim(),
      direction: b.direction,
      locale: typeof b.locale === 'string' ? b.locale.trim() : undefined,
    },
  }
}

// ── Endpoint ─────────────────────────────────────────────────────────────────

/**
 * POST /api/inline-move-block
 *
 * Moves a block up or down in the page layout array.
 * Reads all configuration from `req.payload.config.custom.frontendEditor`.
 */
export const inlineMoveBlockEndpoint: Endpoint = {
  path: '/inline-move-block',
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
      const { pageId, blockId, direction, locale } = parsed.data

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

      // ── Validate move ──────────────────────────────────────────────────────
      const newIndex = direction === 'up' ? blockIndex - 1 : blockIndex + 1

      if (newIndex < 0) {
        return secureJsonResponse(
          { error: 'Cannot move the first block up' },
          { status: 400 },
        )
      }

      if (newIndex >= layout.length) {
        return secureJsonResponse(
          { error: 'Cannot move the last block down' },
          { status: 400 },
        )
      }

      // ── Swap blocks ────────────────────────────────────────────────────────
      const updatedLayout = [...layout]
      const temp = updatedLayout[blockIndex]
      updatedLayout[blockIndex] = updatedLayout[newIndex]
      updatedLayout[newIndex] = temp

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
        message: `Block moved ${direction} successfully`,
        newIndex,
      })
    } catch (error: unknown) {
      req.payload.logger?.error?.(`[inline-move-block] Error: ${String(error)}`)
      return secureJsonResponse({ error: 'An internal error occurred' }, { status: 500 })
    }
  },
}
