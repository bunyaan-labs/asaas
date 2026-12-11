import type { PayloadRequest } from 'payload'

export interface ReadRequestBodyResult {
  rawBody: string
  json: Record<string, unknown> | null
}

export async function readRequestBody(req: PayloadRequest): Promise<ReadRequestBodyResult> {
  let rawBody = ''

  const anyReq = req as unknown as Record<string, unknown>
  if (typeof anyReq.rawBody === 'string') {
    rawBody = anyReq.rawBody
  } else if (typeof (req as any).clone === 'function') {
    try {
      rawBody = await (req as any).clone().text()
    } catch {
      rawBody = ''
    }
  } else if (typeof (req as any).text === 'function') {
    try {
      rawBody = await (req as any).text()
    } catch {
      rawBody = ''
    }
  } else if (anyReq.data !== undefined && anyReq.data !== null) {
    rawBody = typeof anyReq.data === 'string' ? anyReq.data : JSON.stringify(anyReq.data)
  }

  let json: Record<string, unknown> | null = null
  if (rawBody.trim().startsWith('{') || rawBody.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(rawBody)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        json = parsed as Record<string, unknown>
      }
    } catch {
      json = null
    }
  } else if (!rawBody && anyReq.data && typeof anyReq.data === 'object') {
    json = anyReq.data as Record<string, unknown>
  }

  return { rawBody, json }
}

export function extractClientIp(req: PayloadRequest): string | undefined {
  const headers = req?.headers
  if (!headers || typeof headers.get !== 'function') return undefined
  const forwarded = headers.get('x-forwarded-for')
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim()
    if (first) return first
  }
  return (
    headers.get('x-real-ip')?.trim() ||
    headers.get('cf-connecting-ip')?.trim() ||
    undefined
  )
}
