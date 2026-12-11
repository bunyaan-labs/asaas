'use client'

import type { CSSProperties } from 'react'
import { cn } from '../../../utils/cn'
import { useCookieConsent } from './CookieConsentProvider'
import type { CookieConsentBannerProps } from '../types'

interface CookieConsentBannerFullProps extends CookieConsentBannerProps {
  title?: string
  description?: string
  acceptAllLabel?: string
  rejectAllLabel?: string
  customizeLabel?: string
  privacyPolicyLink?: string
  showRejectAll?: boolean
  primaryColor?: string
  backgroundColor?: string
}

type PositionKey = NonNullable<CookieConsentBannerProps['position']>

const positionClasses: Record<PositionKey, string> = {
  bottom: 'bottom-0 left-0 right-0',
  top: 'top-0 left-0 right-0',
  'bottom-left': 'bottom-4 left-4 max-w-md',
  'bottom-right': 'bottom-4 right-4 max-w-md',
}

/**
 * Validates a URL to ensure it's safe to use as an href.
 * Only allows http:// and https:// protocols to prevent javascript: injection.
 */
function getSafeUrl(url: string | undefined): string | undefined {
  if (!url) return undefined

  try {
    const parsed = new URL(url, window.location.origin)
    // Only allow http and https protocols
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href
    }
    return undefined
  } catch {
    // Invalid URL
    return undefined
  }
}

export function CookieConsentBanner({
  position = 'bottom',
  useAsaasTheming = false,
  className,
  title = 'We Use Cookies',
  description = 'We use cookies to enhance your browsing experience.',
  acceptAllLabel = 'Accept All',
  rejectAllLabel = 'Reject All',
  customizeLabel = 'Customize',
  privacyPolicyLink,
  showRejectAll = true,
  primaryColor,
  backgroundColor,
}: CookieConsentBannerFullProps) {
  const { showBanner, acceptAll, rejectAll, openPreferences } = useCookieConsent()

  if (!showBanner) return null

  const positionClass = positionClasses[position]

  // Validate privacy policy URL to prevent javascript: protocol injection
  const safePrivacyPolicyLink = getSafeUrl(privacyPolicyLink)

  // Standalone mode: use provided backgroundColor or fallback to white
  const containerStyle: CSSProperties | undefined = useAsaasTheming
    ? undefined
    : { backgroundColor: backgroundColor || '#ffffff' }

  // Standalone mode: use provided primaryColor or fallback to blue
  const primaryButtonStyle: CSSProperties | undefined = useAsaasTheming
    ? undefined
    : { backgroundColor: primaryColor || '#3b82f6', color: '#ffffff' }

  return (
    <div
      role="dialog"
      aria-label={title}
      aria-modal="false"
      className={cn(
        'fixed z-50 p-4 shadow-lg',
        positionClass,
        useAsaasTheming && 'bg-background text-foreground border border-border',
        className,
      )}
      style={containerStyle}
    >
      <div className="max-w-4xl mx-auto">
        <h2 className={cn('text-lg font-semibold mb-2', useAsaasTheming ? 'text-foreground' : '')}>
          {title}
        </h2>
        <p className={cn('text-sm mb-4', useAsaasTheming && 'text-muted-foreground')}>
          {description}
          {safePrivacyPolicyLink && (
            <>
              {' '}
              <a
                href={safePrivacyPolicyLink}
                className={cn('underline', useAsaasTheming ? 'text-primary' : '')}
                target="_blank"
                rel="noopener noreferrer"
              >
                Privacy Policy
              </a>
            </>
          )}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={acceptAll}
            className={cn(
              'px-4 py-2 rounded text-sm font-medium',
              useAsaasTheming && 'bg-primary text-primary-foreground hover:bg-primary/90',
            )}
            style={primaryButtonStyle}
          >
            {acceptAllLabel}
          </button>
          {showRejectAll && (
            <button
              type="button"
              onClick={rejectAll}
              className={cn(
                'px-4 py-2 rounded text-sm font-medium',
                useAsaasTheming && 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
              )}
            >
              {rejectAllLabel}
            </button>
          )}
          <button
            type="button"
            onClick={openPreferences}
            className={cn(
              'px-4 py-2 rounded text-sm font-medium underline',
              useAsaasTheming && 'text-primary hover:text-primary/80',
            )}
          >
            {customizeLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
