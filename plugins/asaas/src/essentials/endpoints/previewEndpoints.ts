import 'only-server'
import type { Endpoint, PayloadRequest, CollectionSlug } from 'payload'
import crypto from 'crypto'
import { getRoleChecks } from '@/auth/roleChecks'
import { getServerSideURL } from '@/core'

function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  if (bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

/**
 * Core business logic to handle live preview activation.
 * Works seamlessly across Payload API endpoints and Next.js route handlers.
 */
export async function handlePreviewRequest(
  req: Request | PayloadRequest,
  payloadInstance?: any,
): Promise<Response> {
  const serverUrl = getServerSideURL(req)
  const urlString = req.url || 'http://localhost'
  const url = new URL(urlString, serverUrl)
  const searchParams = url.searchParams

  const path = searchParams.get('path')
  const collection = searchParams.get('collection') as CollectionSlug
  const slug = searchParams.get('slug')
  const previewSecret = searchParams.get('previewSecret')

  // Fail closed if PREVIEW_SECRET is not configured or previewSecret parameter is missing
  if (
    !process.env.PREVIEW_SECRET ||
    !previewSecret ||
    !safeCompare(previewSecret, process.env.PREVIEW_SECRET)
  ) {
    return new Response('You are not allowed to preview this page', { status: 403 })
  }

  if (!path || !collection || !slug) {
    return new Response('Insufficient search params', { status: 404 })
  }

  if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\')) {
    return new Response('This endpoint can only be used for relative previews', { status: 400 })
  }

  let payload = (req as PayloadRequest).payload || payloadInstance
  if (!payload) {
    const { getResolvedPayload } = await import('../../core/utils/getResolvedPayload')
    payload = await getResolvedPayload()
  }

  let user = (req as PayloadRequest).user

  if (!user) {
    try {
      const userResult = await payload.auth({
        req: req as unknown as PayloadRequest,
        headers: req.headers,
      })
      user = userResult?.user
    } catch (error) {
      payload.logger?.error?.({ err: error }, 'Error verifying token for live preview')
      return new Response('You are not allowed to preview this page', { status: 403 })
    }
  }

  const roleChecks = getRoleChecks()
  const { draftMode } = await import('next/headers')
  const draft = await draftMode()

  if (!user || (!roleChecks.isAdmin(user) && !roleChecks.isEditor(user))) {
    draft.disable()
    return new Response('Forbidden: Admin or Editor permissions required for draft preview', {
      status: 403,
    })
  }

  draft.enable()

  const targetUrl = new URL(path, serverUrl)
  return Response.redirect(targetUrl.toString(), 307)
}

/**
 * Core business logic to handle exiting live preview / draft mode.
 */
export async function handleExitPreviewRequest(): Promise<Response> {
  const { draftMode } = await import('next/headers')
  const draft = await draftMode()
  draft.disable()
  return new Response('Draft mode is disabled', {
    status: 200,
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    },
  })
}

// ─── Payload CMS Endpoints ───────────────────────────────────────────────────

export const previewEndpoint: Omit<Endpoint, 'root'> = {
  path: '/preview',
  method: 'get',
  handler: async (req: PayloadRequest) => {
    return handlePreviewRequest(req)
  },
}

export const nextPreviewEndpoint: Omit<Endpoint, 'root'> = {
  path: '/next/preview',
  method: 'get',
  handler: async (req: PayloadRequest) => {
    return handlePreviewRequest(req)
  },
}

export const exitPreviewEndpoint: Omit<Endpoint, 'root'> = {
  path: '/exit-preview',
  method: 'get',
  handler: async () => {
    return handleExitPreviewRequest()
  },
}

export const nextExitPreviewEndpoint: Omit<Endpoint, 'root'> = {
  path: '/next/exit-preview',
  method: 'get',
  handler: async () => {
    return handleExitPreviewRequest()
  },
}

// ─── Next.js Route Handlers ──────────────────────────────────────────────────

/**
 * Turnkey Route Handler for Next.js preview routes.
 *
 * ```ts
 * // app/(frontend)/next/preview/route.ts (optional)
 * import { previewHandler } from '@bunyaan/asaas/server'
 * export const GET = previewHandler
 * ```
 */
export async function previewHandler(req: Request): Promise<Response> {
  return handlePreviewRequest(req)
}

/**
 * Turnkey Route Handler for Next.js exit-preview routes.
 *
 * ```ts
 * // app/(frontend)/next/exit-preview/route.ts (optional)
 * import { exitPreviewHandler } from '@bunyaan/asaas/server'
 * export const GET = exitPreviewHandler
 * ```
 */
export async function exitPreviewHandler(): Promise<Response> {
  return handleExitPreviewRequest()
}
