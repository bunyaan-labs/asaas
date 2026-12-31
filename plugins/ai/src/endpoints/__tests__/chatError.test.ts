import { describe, expect, it } from 'vitest'
import { AIConfigError } from '../../errors'
import { extractProviderErrorDetails, formatChatError } from '../chatError'

describe('chatError formatting', () => {
  it('formats AIConfigError with config errorType and 503 status', () => {
    const res = formatChatError(new AIConfigError("[payload-ai] No model configured for slot 'chat'."))
    expect(res.errorType).toBe('config')
    expect(res.status).toBe(503)
    expect(res.error).toContain('AI Settings → Slots')
  })

  it('extracts JSON provider message from APICallError responseBody', () => {
    const apiErr = {
      name: 'AI_APICallError',
      message: 'Bad Request',
      statusCode: 400,
      responseBody: JSON.stringify({
        error: { message: 'Invalid JSON schema: unknown format starts_with' },
      }),
    }
    const details = extractProviderErrorDetails(apiErr)
    expect(details.statusCode).toBe(400)
    expect(details.message).toBe('Invalid JSON schema: unknown format starts_with')

    const formatted = formatChatError(apiErr)
    expect(formatted.errorType).toBe('provider')
    expect(formatted.status).toBe(400)
    expect(formatted.error).toContain('unknown format starts_with')
  })

  it('unwraps RetryError lastError to surface the real provider failure', () => {
    const retryErr = {
      name: 'AI_RetryError',
      message: 'Failed after 3 attempts',
      lastError: {
        statusCode: 401,
        responseBody: JSON.stringify({ error: { message: 'Incorrect API key provided' } }),
      },
    }
    const formatted = formatChatError(retryErr)
    expect(formatted.errorType).toBe('config')
    expect(formatted.status).toBe(401)
    expect(formatted.error).toContain('authentication failed')
  })

  it('maps quota, permission, model-not-found, rate-limit, outage, and network errors cleanly', () => {
    expect(formatChatError({ statusCode: 402, message: 'insufficient balance' })).toMatchObject({
      errorType: 'config',
      status: 402,
    })
    expect(formatChatError({ statusCode: 403, message: 'Forbidden' })).toMatchObject({
      errorType: 'config',
      status: 403,
    })
    expect(
      formatChatError({ statusCode: 404, message: 'model gpt-99 not found' }).error,
    ).toContain('gpt-99')
    expect(formatChatError({ statusCode: 429, message: 'rate limit' })).toMatchObject({
      errorType: 'rate_limit',
      status: 429,
    })
    expect(formatChatError({ statusCode: 503, message: 'Service Unavailable' })).toMatchObject({
      errorType: 'provider',
      status: 502,
    })
    expect(formatChatError(new Error('connect ECONNRESET'))).toMatchObject({
      errorType: 'network',
      status: 502,
    })
    expect(formatChatError(new Error('request timeout'))).toMatchObject({
      errorType: 'network',
      status: 502,
    })
  })

  it('never returns bare "An error occurred."', () => {
    const fromGeneric = formatChatError(new Error('An error occurred.'))
    expect(fromGeneric.error).not.toBe('An error occurred.')
    expect(fromGeneric.error.length).toBeGreaterThan(15)

    const fromNull = formatChatError(null)
    expect(fromNull.error).not.toBe('An error occurred.')
    expect(fromNull.error.length).toBeGreaterThan(10)
  })
})
