import { AIConfigError } from '../errors'

export interface FormattedChatError {
  error: string
  errorType?: 'config' | 'network' | 'rate_limit' | 'provider'
  status: number
}

function tryExtractMessageFromJson(value: unknown): string | undefined {
  if (!value) return undefined
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed) return undefined
    try {
      const parsed = JSON.parse(trimmed)
      return tryExtractMessageFromJson(parsed) ?? trimmed
    } catch {
      return trimmed
    }
  }
  if (typeof value === 'object' && !Array.isArray(value)) {
    const rec = value as Record<string, unknown>
    if (rec['error']) {
      if (typeof rec['error'] === 'string' && rec['error'].trim()) {
        return rec['error'].trim()
      }
      const nested = tryExtractMessageFromJson(rec['error'])
      if (nested) return nested
    }
    if (typeof rec['message'] === 'string' && rec['message'].trim()) {
      return rec['message'].trim()
    }
    if (typeof rec['detail'] === 'string' && rec['detail'].trim()) {
      return rec['detail'].trim()
    }
  }
  return undefined
}

/**
 * Extracts the most actionable error message and HTTP status code from
 * AI SDK errors (RetryError, APICallError, AIConfigError, nested causes, etc.).
 */
export function extractProviderErrorDetails(
  err: unknown,
  seen = new Set<unknown>(),
): { message: string; statusCode?: number } {
  if (err == null) {
    return { message: 'The AI request failed. Please try again.' }
  }
  if (typeof err === 'string') {
    return { message: err.trim() || 'The AI request failed. Please try again.' }
  }
  if (typeof err !== 'object' || seen.has(err)) {
    return { message: String(err) || 'The AI request failed. Please try again.' }
  }

  seen.add(err)
  const rec = err as Record<string, unknown>

  // Unwrap AI SDK RetryError to its final underlying failure
  if (rec['lastError']) {
    const inner = extractProviderErrorDetails(rec['lastError'], seen)
    if (inner.message && inner.message !== 'An error occurred.') {
      return inner
    }
  }
  if (Array.isArray(rec['errors']) && rec['errors'].length > 0) {
    const last = rec['errors'][rec['errors'].length - 1]
    const inner = extractProviderErrorDetails(last, seen)
    if (inner.message && inner.message !== 'An error occurred.') {
      return inner
    }
  }

  const statusCode =
    typeof rec['statusCode'] === 'number'
      ? rec['statusCode']
      : typeof rec['status'] === 'number'
        ? rec['status']
        : undefined

  // Prefer structured provider API error body/data over generic wrapper messages
  const bodyMessage =
    tryExtractMessageFromJson(rec['responseBody']) ??
    tryExtractMessageFromJson(rec['data'])

  if (bodyMessage) {
    return { message: bodyMessage, statusCode }
  }

  const ownMessage = typeof rec['message'] === 'string' ? rec['message'].trim() : ''

  if (rec['cause']) {
    const causeDetails = extractProviderErrorDetails(rec['cause'], seen)
    if (
      !ownMessage ||
      ownMessage === 'An error occurred.' ||
      ownMessage.startsWith('Failed after ')
    ) {
      return {
        message: causeDetails.message || ownMessage,
        statusCode: statusCode ?? causeDetails.statusCode,
      }
    }
    return {
      message: ownMessage,
      statusCode: statusCode ?? causeDetails.statusCode,
    }
  }

  if (ownMessage) {
    return { message: ownMessage, statusCode }
  }

  return { message: String(err), statusCode }
}

/**
 * Formats pre-stream and in-stream AI chat errors into clear, actionable
 * admin-facing messages with typed error categories and HTTP statuses.
 */
export function formatChatError(err: unknown): FormattedChatError {
  if (err instanceof AIConfigError) {
    let userMsg = err.message.replace(/^\[payload-ai\]\s*/i, '').trim()
    if (err.message.includes("No model configured for slot 'chat'")) {
      userMsg =
        'No chat model has been selected. Go to AI Settings → Slots and assign a model to the Chat slot.'
    } else if (err.message.includes('not configured or is disabled')) {
      userMsg =
        'The selected AI provider is disabled. Go to AI Settings → Providers and enable it.'
    } else if (err.message.includes('does not support')) {
      userMsg = 'The configured AI provider does not support this feature. Check AI Settings.'
    } else if (!userMsg) {
      userMsg = 'The AI plugin is not fully configured. Check AI Settings.'
    }
    return { error: userMsg, errorType: 'config', status: 503 }
  }

  const { message, statusCode } = extractProviderErrorDetails(err)
  const rawLower = message.toLowerCase()
  const rawName = err instanceof Error ? err.name.toLowerCase() : ''

  // Network / connection errors
  if (
    rawLower.includes('econnreset') ||
    rawLower.includes('econnrefused') ||
    rawLower.includes('enetunreach') ||
    rawLower.includes('ehostunreach')
  ) {
    return {
      error:
        'Connection to the AI provider failed. The server may be unreachable or there may be a network issue. Please try again.',
      errorType: 'network',
      status: 502,
    }
  }
  if (rawLower.includes('etimedout') || rawLower.includes('timeout')) {
    return {
      error: 'The AI provider took too long to respond. Please try again.',
      errorType: 'network',
      status: 502,
    }
  }
  if (rawLower.includes('enotfound') || rawLower.includes('getaddrinfo')) {
    return {
      error: 'Could not reach the AI provider. Please check your network connection and Base URL.',
      errorType: 'network',
      status: 502,
    }
  }
  if (rawLower.includes('certificate') || rawLower.includes('ssl') || rawLower.includes('tls')) {
    return {
      error: 'Secure connection to the AI provider failed. There may be a certificate issue.',
      errorType: 'network',
      status: 502,
    }
  }

  // Auth / key / permission / billing / model errors
  if (
    statusCode === 401 ||
    rawLower.includes('unauthorized') ||
    rawLower.includes('invalid_api_key') ||
    rawLower.includes('incorrect api key') ||
    rawLower.includes('api key not valid') ||
    rawName.includes('loadapikeyerror')
  ) {
    return {
      error:
        'AI provider authentication failed. Your API key may be invalid or expired. Check AI Settings → Providers.',
      errorType: 'config',
      status: 401,
    }
  }
  if (
    statusCode === 402 ||
    rawLower.includes('insufficient_quota') ||
    rawLower.includes('insufficient balance') ||
    rawLower.includes('billing') ||
    rawLower.includes('credit')
  ) {
    return {
      error:
        'AI provider quota or billing limit reached. Check your provider account balance and billing settings.',
      errorType: 'config',
      status: 402,
    }
  }
  if (statusCode === 403 || rawLower.includes('forbidden')) {
    return {
      error:
        'Access denied by the AI provider. Your API key may not have permission for this model.',
      errorType: 'config',
      status: 403,
    }
  }
  if (
    statusCode === 404 ||
    rawLower.includes('model_not_found') ||
    (rawLower.includes('model') && rawLower.includes('not found'))
  ) {
    return {
      error: `The configured AI model was not found (${message}). Check the Model Name in AI Settings → Slots.`,
      errorType: 'config',
      status: 400,
    }
  }
  if (statusCode === 429 || rawLower.includes('rate limit') || rawLower.includes('too many requests')) {
    return {
      error: 'Rate limit exceeded. Please wait a moment and try again.',
      errorType: 'rate_limit',
      status: 429,
    }
  }
  if (
    statusCode === 400 ||
    rawLower.includes('bad request') ||
    rawLower.includes('invalid_argument')
  ) {
    return {
      error: `The AI provider rejected the request: ${message}`,
      errorType: 'provider',
      status: 400,
    }
  }
  if (
    statusCode === 500 ||
    statusCode === 502 ||
    statusCode === 503 ||
    statusCode === 504 ||
    rawLower.includes('internal server error') ||
    rawLower.includes('bad gateway') ||
    rawLower.includes('service unavailable') ||
    rawLower.includes('gateway timeout')
  ) {
    return {
      error: 'The AI provider is experiencing issues. Please try again in a few moments.',
      errorType: 'provider',
      status: 502,
    }
  }

  const safeMessage =
    !message || message === 'An error occurred.'
      ? 'The AI request failed. Please check your AI Settings or try again.'
      : message

  return {
    error: safeMessage,
    errorType: 'provider',
    status: statusCode && statusCode >= 400 && statusCode < 600 ? statusCode : 500,
  }
}
