import 'only-server'

import { getPayload } from 'payload'

async function getResolvedPayload() {
  const configModule = await import('@payload-config')
  const config = configModule.default || configModule
  return getPayload({ config })
}

/**
 * Checks if Cloudflare Turnstile is enabled and configured in settings.
 */
export async function isTurnstileConfigured(): Promise<boolean> {
  const payload = await getResolvedPayload()
  const settings = await payload.findGlobal({
    slug: 'settings',
    overrideAccess: true,
  })

  const { enabled, siteKey, secretKey } = (settings as any)?.cloudflareTurnstile || {}
  return !!(enabled && siteKey && secretKey)
}

/**
 * Verifies a Cloudflare Turnstile token server-side.
 *
 * @param token The token received from the frontend (`cf-turnstile-response`).
 * @returns boolean indicating if the verification passed.
 */
export async function verifyCloudflareTurnstile(
  token: string | null | undefined,
): Promise<boolean> {
  const payload = await getResolvedPayload()
  const settings = await payload.findGlobal({
    slug: 'settings',
    overrideAccess: true,
  })

  const { enabled, secretKey } = (settings as any)?.cloudflareTurnstile || {}

  if (!enabled || !secretKey) {
    payload.logger.warn(
      'Cloudflare Turnstile is not configured or enabled. Skipping verification.',
    )
    return true // Unconfigured — allow through
  }

  if (!token) {
    payload.logger.warn('Cloudflare Turnstile token is missing. Rejecting request.')
    return false
  }

  try {
    const formData = new URLSearchParams()
    formData.append('secret', secretKey)
    formData.append('response', token)

    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData.toString(),
    })

    const data = await response.json()

    if (!response.ok) {
      payload.logger.error({ msg: 'Cloudflare Turnstile API error:', data })
      return false
    }

    if (!data.success) {
      payload.logger.warn({
        msg: `Cloudflare Turnstile verification failed. Error codes: ${(data['error-codes'] || []).join(', ')}`,
      })
      return false
    }

    return true
  } catch (err) {
    payload.logger.error({ msg: 'Error verifying Cloudflare Turnstile:', err })
    return false
  }
}
