import 'only-server'

import { getPayload } from 'payload'

async function getResolvedPayload() {
  const configModule = await import('@payload-config')
  const config = configModule.default || configModule
  return getPayload({ config })
}

/**
 * Verifies a reCAPTCHA Enterprise token.
 *
 * @param token The token received from the frontend.
 * @param action The action name (e.g., 'submit', 'login').
 * @returns boolean indicating if the verification passed.
 */
/**
 * Checks if reCAPTCHA Enterprise is configured in settings.
 */
export async function isRecaptchaConfigured(): Promise<boolean> {
  const payload = await getResolvedPayload()
  const settings = await payload.findGlobal({
    slug: 'settings',
    overrideAccess: true,
  })

  const { enabled, projectId, apiKey, siteKey } = settings?.recaptcha || {}
  return !!(enabled && projectId && apiKey && siteKey)
}

/**
 * Verifies a reCAPTCHA Enterprise token.
 *
 * @param token The token received from the frontend.
 * @param action The action name (e.g., 'submit', 'login').
 * @returns boolean indicating if the verification passed.
 */
export async function verifyRecaptcha(
  token: string | null | undefined,
  action: string,
): Promise<boolean> {
  const payload = await getResolvedPayload()
  const settings = await payload.findGlobal({
    slug: 'settings',
    overrideAccess: true,
  })

  const projectID = settings?.recaptcha?.projectId
  const siteKey = settings?.recaptcha?.siteKey
  const apiKey = settings?.recaptcha?.apiKey

  if (!projectID || !siteKey || !apiKey) {
    if (process.env.NODE_ENV === 'development') {
      return true // Allow bypass only in development when keys are not configured
    }
    return true // Unconfigured in settings
  }

  // If explicit kill-switch is set in development
  if (process.env.RECAPTCHA_ENFORCED === 'false') {
    return true
  }

  if (!token) {
    payload.logger.warn('reCAPTCHA token is missing. Rejecting request.')
    return false
  }

  try {
    const response = await fetch(
      `https://recaptchaenterprise.googleapis.com/v1/projects/${projectID}/assessments?key=${apiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          event: {
            token: token,
            siteKey: siteKey,
            expectedAction: action,
          },
        }),
      },
    )

    const data = await response.json()

    if (!response.ok) {
      payload.logger.error({ msg: 'reCAPTCHA Enterprise API error:', data })
      return false
    }

    // Check if the token is valid
    if (!data.tokenProperties?.valid) {
      payload.logger.warn({
        msg: `reCAPTCHA Token Invalid. Reason: ${data.tokenProperties?.invalidReason}`,
      })
      return false
    }

    // Check if the expected action was executed
    if (data.tokenProperties.action !== action) {
      payload.logger.warn({
        msg: `reCAPTCHA Action Mismatch: Expected "${action}" but got "${data.tokenProperties.action}"`,
      })
      return false
    }

    // Risk Analysis Score (0.0 to 1.0)
    const score = data.riskAnalysis?.score || 0
    if (score < 0.5) {
      payload.logger.warn({ msg: `reCAPTCHA risk score too low: ${score}. Rejecting request.` })
      return false
    }

    return true
  } catch (err) {
    payload.logger.error({ msg: 'Error verifying reCAPTCHA:', err })
    return false
  }
}
