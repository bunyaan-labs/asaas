export type DetectedDeviceType = 'desktop' | 'mobile' | 'tablet' | 'other'

const TABLET_UA_REGEX = /(tablet|ipad|playbook|silk)|(android(?!.*mobi))/i
const MOBILE_UA_REGEX =
  /mobile|iphone|ipod|android|blackberry|iemobile|kindle|silk-accelerated|(hpw|web)os|opera m(obi|ini)/i

/**
 * Classifies a device strictly from a User-Agent string (case-insensitive) and
 * optional client `navigator.maxTouchPoints` (to recognize iPadOS desktop-mode UAs).
 */
export function detectDeviceTypeFromUserAgent(
  userAgent: string,
  maxTouchPoints = 0,
): 'mobile' | 'tablet' | 'desktop' {
  const ua = (userAgent || '').trim()
  if (!ua) return 'desktop'

  if (TABLET_UA_REGEX.test(ua)) {
    return 'tablet'
  }
  // iPadOS 13+ sends a desktop Macintosh UA by default; touch points distinguish it from a Mac.
  if (/macintosh/i.test(ua) && maxTouchPoints > 1) {
    return 'tablet'
  }
  if (MOBILE_UA_REGEX.test(ua)) {
    return 'mobile'
  }
  return 'desktop'
}

/**
 * Resolves device type on the server, trusting explicit non-desktop client hints
 * (e.g. iPadOS `maxTouchPoints` detection) while falling back to the HTTP
 * `user-agent` header whenever the client omits `deviceType` or reports `desktop`.
 */
export function resolveDeviceType(
  rawClientDevice: unknown,
  userAgent: string,
): DetectedDeviceType {
  const normalized =
    typeof rawClientDevice === 'string' ? rawClientDevice.trim().toLowerCase() : ''

  if (normalized === 'mobile' || normalized === 'tablet' || normalized === 'other') {
    return normalized
  }

  const uaDevice = detectDeviceTypeFromUserAgent(userAgent)
  if (uaDevice !== 'desktop') {
    return uaDevice
  }

  return 'desktop'
}
