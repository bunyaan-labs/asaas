'use client'

import { cn } from '../../../utils/cn'
import { useCookieConsent } from './CookieConsentProvider'

export interface CookieSettingsButtonProps {
  /** Use Asaas semantic theming tokens */
  useAsaasTheming?: boolean
  /** Button label text */
  label?: string
  /** Additional CSS classes */
  className?: string
  /** Button variant */
  variant?: 'text' | 'outline' | 'solid' | 'icon'
  /** Position for floating variant (fixed position on screen) */
  floating?: 'bottom-left' | 'bottom-right' | false
  /** Aria label for accessibility (used when variant is 'icon') */
  ariaLabel?: string
}

/**
 * A button that allows users to reopen the cookie preferences modal
 * after they've already made a consent choice.
 *
 * GDPR requires that users can withdraw or modify consent at any time.
 * Place this in your footer, settings page, or as a floating button.
 *
 * @example
 * // In footer
 * <CookieSettingsButton label="Cookie Settings" variant="text" />
 *
 * @example
 * // Floating icon button
 * <CookieSettingsButton variant="icon" floating="bottom-left" />
 */
export function CookieSettingsButton({
  useAsaasTheming = false,
  label = 'Cookie Settings',
  className,
  variant = 'text',
  floating = false,
  ariaLabel = 'Open cookie preferences',
}: CookieSettingsButtonProps) {
  const { openPreferences, consentState } = useCookieConsent()

  // Only show if user has already consented (banner is hidden)
  // This prevents showing two ways to access preferences simultaneously
  if (!consentState?.hasConsented) return null

  const floatingClasses = floating
    ? cn(
        'fixed z-40',
        floating === 'bottom-left' && 'bottom-4 left-4',
        floating === 'bottom-right' && 'bottom-4 right-4',
      )
    : ''

  const baseClasses = 'transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2'

  const variantClasses = {
    text: cn(
      'text-sm underline',
      useAsaasTheming
        ? 'text-muted-foreground hover:text-foreground focus-visible:ring-primary'
        : 'text-gray-600 hover:text-gray-900',
    ),
    outline: cn(
      'px-3 py-1.5 text-sm rounded border',
      useAsaasTheming
        ? 'border-border text-foreground hover:bg-secondary focus-visible:ring-primary'
        : 'border-gray-300 text-gray-700 hover:bg-gray-50',
    ),
    solid: cn(
      'px-3 py-1.5 text-sm rounded',
      useAsaasTheming
        ? 'bg-secondary text-secondary-foreground hover:bg-secondary/80 focus-visible:ring-primary'
        : 'bg-gray-200 text-gray-800 hover:bg-gray-300',
    ),
    icon: cn(
      'p-2 rounded-full shadow-lg',
      useAsaasTheming
        ? 'bg-background text-foreground border border-border hover:bg-secondary focus-visible:ring-primary'
        : 'bg-white text-gray-700 hover:bg-gray-100',
    ),
  }

  return (
    <button
      type="button"
      onClick={openPreferences}
      aria-label={variant === 'icon' ? ariaLabel : undefined}
      className={cn(baseClasses, variantClasses[variant], floatingClasses, className)}
    >
      {variant === 'icon' ? (
        // Cookie icon SVG
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5" />
          <path d="M8.5 8.5v.01" />
          <path d="M16 15.5v.01" />
          <path d="M12 12v.01" />
          <path d="M11 17v.01" />
          <path d="M7 14v.01" />
        </svg>
      ) : (
        label
      )}
    </button>
  )
}
