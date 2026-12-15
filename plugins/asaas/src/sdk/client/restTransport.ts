import type { AsaasClientConfig } from '../types'

/**
 * Recursively serializes query parameters (including Payload nested `where` filters
 * and arrays) into URL bracket notation compatible with Payload REST endpoints.
 */
export function serializeQueryParams(params: Record<string, unknown>): string {
  const pairs: string[] = []

  const append = (key: string, value: unknown) => {
    if (value === undefined) return
    if (value === null) {
      pairs.push(`${encodeURIComponent(key)}=`)
      return
    }
    if (Array.isArray(value)) {
      value.forEach((item, index) => {
        append(`${key}[${index}]`, item)
      })
      return
    }
    if (value instanceof Date) {
      pairs.push(`${encodeURIComponent(key)}=${encodeURIComponent(value.toISOString())}`)
      return
    }
    if (typeof value === 'object') {
      for (const [subKey, subValue] of Object.entries(value as Record<string, unknown>)) {
        append(`${key}[${subKey}]`, subValue)
      }
      return
    }
    pairs.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
  }

  for (const [rootKey, rootValue] of Object.entries(params)) {
    append(rootKey, rootValue)
  }

  return pairs.join('&')
}

export class AsaasRestError extends Error {
  status: number
  data: unknown

  constructor(message: string, status: number, data: unknown) {
    super(message)
    this.name = 'AsaasRestError'
    this.status = status
    this.data = data
  }
}

export interface RestRequestOptions extends RequestInit {
  query?: Record<string, unknown>
}

export interface RestTransport {
  buildUrl: (path: string, query?: Record<string, unknown>) => string
  request: <T = any>(path: string, init?: RestRequestOptions) => Promise<T>
  baseUrl: string
  fetchFn: typeof fetch
}

/**
 * Lightweight, zero-dependency REST transport wrapping Payload REST endpoints
 * and Asaas custom API routes.
 */
export function createRestTransport(config?: AsaasClientConfig): RestTransport {
  const baseUrl = (config?.baseUrl || '').replace(/\/+$/, '')
  const fetchFn: typeof fetch =
    config?.fetchFn ??
    ((...args: Parameters<typeof fetch>) => {
      if (typeof globalThis.fetch !== 'function') {
        throw new Error('Fetch API is not available in this environment. Pass `fetchFn` to createAsaasClient().')
      }
      return globalThis.fetch(...args)
    })

  const buildUrl = (path: string, query?: Record<string, unknown>): string => {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`
    const fullPath = `${baseUrl}${normalizedPath}`
    if (!query) return fullPath

    const qs = serializeQueryParams(query)
    if (!qs) return fullPath
    const separator = fullPath.includes('?') ? '&' : '?'
    return `${fullPath}${separator}${qs}`
  }

  const request = async <T = any>(path: string, init?: RestRequestOptions): Promise<T> => {
    const { query, headers: customHeaders, body, credentials, ...restInit } = init ?? {}
    const url = buildUrl(path, query)

    const headers = new Headers(customHeaders)
    if (typeof body === 'string' && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json')
    }

    const res = await fetchFn(url, {
      ...restInit,
      headers,
      body,
      credentials: credentials ?? 'include',
    })

    const text = await res.text().catch(() => '')
    let parsed: any = null
    if (text) {
      try {
        parsed = JSON.parse(text)
      } catch {
        parsed = text
      }
    }

    if (!res.ok) {
      const errorMessage =
        (parsed && typeof parsed === 'object'
          ? parsed.message || parsed.error || parsed.errors?.[0]?.message
          : typeof parsed === 'string' && parsed.trim()) ||
        `Request to ${path} failed with status ${res.status}`

      throw new AsaasRestError(String(errorMessage), res.status, parsed)
    }

    return parsed as T
  }

  return {
    baseUrl,
    fetchFn,
    buildUrl,
    request,
  }
}
