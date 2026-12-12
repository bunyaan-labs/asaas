import 'only-server'
import http from 'node:http'
import https from 'node:https'
import { isIPv4 } from 'node:net'
import { Readable } from 'node:stream'

const RETRYABLE_NETWORK_CODES = new Set([
  'ECONNRESET',
  'ECONNREFUSED',
  'ETIMEDOUT',
  'ENETUNREACH',
  'EHOSTUNREACH',
  'EAI_AGAIN',
])

const NULL_BODY_STATUSES = new Set([101, 204, 205, 304])

function collectErrorSignals(err: unknown, seen = new Set<unknown>()): string[] {
  if (!err || seen.has(err)) return []
  seen.add(err)

  const signals: string[] = []
  if (typeof err === 'string') {
    signals.push(err)
    return signals
  }
  if (typeof err === 'object') {
    const record = err as {
      code?: unknown
      message?: unknown
      cause?: unknown
      errors?: unknown
    }
    if (typeof record.code === 'string') signals.push(record.code)
    if (typeof record.message === 'string') signals.push(record.message)
    if (record.cause) signals.push(...collectErrorSignals(record.cause, seen))
    if (Array.isArray(record.errors)) {
      for (const nested of record.errors) {
        signals.push(...collectErrorSignals(nested, seen))
      }
    }
  }
  return signals
}

function isRetryableNetworkError(err: unknown): boolean {
  const signals = collectErrorSignals(err)
  return signals.some((signal) => {
    if (RETRYABLE_NETWORK_CODES.has(signal)) return true
    for (const code of RETRYABLE_NETWORK_CODES) {
      if (signal.includes(code)) return true
    }
    return false
  })
}

async function normalizeRequest(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<{
  url: URL
  method: string
  headers: Record<string, string>
  body?: Buffer
  signal?: AbortSignal
}> {
  const request =
    typeof input === 'string' || input instanceof URL
      ? new Request(input.toString(), init)
      : init
        ? new Request(input, init)
        : input

  const url = new URL(request.url)
  const headers: Record<string, string> = {}
  request.headers.forEach((value, key) => {
    headers[key] = value
  })

  let body: Buffer | undefined
  if (request.body !== null && request.method !== 'GET' && request.method !== 'HEAD') {
    const buf = await request.arrayBuffer()
    if (buf.byteLength > 0) {
      body = Buffer.from(buf)
      if (!headers['content-length'] && !headers['Content-Length']) {
        headers['content-length'] = String(body.byteLength)
      }
    }
  }

  return {
    url,
    method: request.method,
    headers,
    body,
    signal: init?.signal ?? request.signal,
  }
}

function requestOverIpv4(params: {
  url: URL
  method: string
  headers: Record<string, string>
  body?: Buffer
  signal?: AbortSignal
}): Promise<Response> {
  const { url, method, headers, body, signal } = params
  const transport = url.protocol === 'https:' ? https : http

  return new Promise<Response>((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new DOMException('The operation was aborted.', 'AbortError'))
      return
    }

    const req = transport.request(
      url,
      {
        method,
        headers,
        family: 4,
        signal,
      },
      (res) => {
        const status = res.statusCode ?? 200
        const responseHeaders = new Headers()
        for (const [key, value] of Object.entries(res.headers)) {
          if (value === undefined) continue
          if (Array.isArray(value)) {
            for (const item of value) responseHeaders.append(key, item)
          } else {
            responseHeaders.set(key, value)
          }
        }

        const responseBody = NULL_BODY_STATUSES.has(status)
          ? null
          : (Readable.toWeb(res) as ReadableStream<Uint8Array>)

        resolve(
          new Response(responseBody, {
            status,
            statusText: res.statusMessage ?? '',
            headers: responseHeaders,
          }),
        )
      },
    )

    req.on('error', (err) => {
      reject(err)
    })

    if (body && body.byteLength > 0) {
      req.write(body)
    }
    req.end()
  })
}

/**
 * Fetch wrapper for AI provider adapters that falls back to IPv4 when the
 * default fetch fails with a socket/network error (e.g. broken local IPv6 TLS
 * causing `ECONNRESET` or `localhost` `::1` `ECONNREFUSED` in Node.js).
 */
export async function resilientProviderFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const retryInput = input instanceof Request && input.body !== null ? input.clone() : input
  try {
    return await globalThis.fetch(input, init)
  } catch (err) {
    if (init?.signal?.aborted || (retryInput instanceof Request && retryInput.signal.aborted)) {
      throw err
    }
    if (!isRetryableNetworkError(err)) {
      throw err
    }
    if (typeof process === 'undefined' || !process.versions?.node) {
      throw err
    }

    let rawUrl: string
    if (typeof retryInput === 'string') {
      rawUrl = retryInput
    } else if (retryInput instanceof URL) {
      rawUrl = retryInput.toString()
    } else {
      rawUrl = retryInput.url
    }

    let parsed: URL
    try {
      parsed = new URL(rawUrl)
    } catch {
      throw err
    }

    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw err
    }
    // Already targeted an explicit IPv4 literal — retrying IPv4 won't help.
    if (isIPv4(parsed.hostname)) {
      throw err
    }

    try {
      const normalized = await normalizeRequest(retryInput, init)
      return await requestOverIpv4(normalized)
    } catch {
      throw err
    }
  }
}
