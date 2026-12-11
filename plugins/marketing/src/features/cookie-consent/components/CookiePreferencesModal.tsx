'use client'

import { useEffect, useState, useCallback } from 'react'
import { cn } from '../../../utils/cn'
import { useCookieConsent } from './CookieConsentProvider'
import type { CookieCategory, CookieConsentBannerProps } from '../types'

interface CookiePreferencesModalProps extends CookieConsentBannerProps {
  categoryDescriptions?: Partial<Record<CookieCategory, string>>
  title?: string
  necessaryLabel?: string
  analyticsLabel?: string
  marketingLabel?: string
  preferencesLabel?: string
  savePreferencesLabel?: string
  cancelLabel?: string
}

export function CookiePreferencesModal({
  useAsaasTheming = false,
  className,
  categoryDescriptions = {},
  title = 'Cookie Preferences',
  necessaryLabel = 'Necessary',
  analyticsLabel = 'Analytics',
  marketingLabel = 'Marketing',
  preferencesLabel = 'Preferences',
  savePreferencesLabel = 'Save Preferences',
  cancelLabel = 'Cancel',
}: CookiePreferencesModalProps) {
  const { isPreferencesOpen, acceptCategories, closePreferences, consentState } = useCookieConsent()

  const [analyticsEnabled, setAnalyticsEnabled] = useState(
    consentState?.categories.analytics ?? false,
  )
  const [marketingEnabled, setMarketingEnabled] = useState(
    consentState?.categories.marketing ?? false,
  )
  const [preferencesEnabled, setPreferencesEnabled] = useState(
    consentState?.categories.preferences ?? false,
  )

  // Sync toggle states each time the modal is opened
  useEffect(() => {
    if (isPreferencesOpen) {
      setAnalyticsEnabled(consentState?.categories.analytics ?? false)
      setMarketingEnabled(consentState?.categories.marketing ?? false)
      setPreferencesEnabled(consentState?.categories.preferences ?? false)
    }
  }, [isPreferencesOpen, consentState])

  // Handle Escape key to close modal (WCAG 2.1 SC 2.1.2)
  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closePreferences()
      }
    },
    [closePreferences],
  )

  useEffect(() => {
    if (isPreferencesOpen) {
      document.addEventListener('keydown', handleKeyDown)
      return () => document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isPreferencesOpen, handleKeyDown])

  if (!isPreferencesOpen) return null

  const handleSave = () => {
    const selected: CookieCategory[] = ['necessary']
    if (analyticsEnabled) selected.push('analytics')
    if (marketingEnabled) selected.push('marketing')
    if (preferencesEnabled) selected.push('preferences')
    acceptCategories(selected)
  }

  // Standalone mode inline styles (fallback when not using Asaas theming)
  const overlayStyle = useAsaasTheming ? undefined : { backgroundColor: 'rgba(0, 0, 0, 0.5)' }
  const panelStyle = useAsaasTheming ? undefined : { backgroundColor: '#ffffff', color: '#1f2937' }
  const secondaryButtonStyle = useAsaasTheming
    ? undefined
    : { backgroundColor: '#e5e7eb', color: '#374151' }
  const primaryButtonStyle = useAsaasTheming
    ? undefined
    : { backgroundColor: '#3b82f6', color: '#ffffff' }

  return (
    <div
      className={cn(
        'fixed inset-0 z-50 flex items-center justify-center',
        useAsaasTheming && 'bg-foreground/20',
      )}
      style={overlayStyle}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          'w-full max-w-lg rounded-lg p-6 shadow-xl mx-4',
          useAsaasTheming && 'bg-background text-foreground border border-border',
          className,
        )}
        style={panelStyle}
      >
        <h2 className={cn('text-xl font-semibold mb-4', useAsaasTheming ? 'text-foreground' : '')}>
          {title}
        </h2>

        <div className="space-y-4">
          {/* Necessary — always enabled, not toggleable */}
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <span className={cn('font-medium text-sm', useAsaasTheming ? 'text-foreground' : '')}>
                {necessaryLabel}
              </span>
              {categoryDescriptions.necessary && (
                <p className={cn('text-xs mt-1', useAsaasTheming && 'text-muted-foreground')}>
                  {categoryDescriptions.necessary}
                </p>
              )}
            </div>
            <input
              type="checkbox"
              checked
              disabled
              className="mt-0.5 ml-4"
              aria-label={necessaryLabel}
            />
          </div>

          {/* Analytics */}
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <label
                htmlFor="cc-analytics-toggle"
                className={cn('font-medium text-sm', useAsaasTheming ? 'text-foreground' : '')}
              >
                {analyticsLabel}
              </label>
              {categoryDescriptions.analytics && (
                <p className={cn('text-xs mt-1', useAsaasTheming && 'text-muted-foreground')}>
                  {categoryDescriptions.analytics}
                </p>
              )}
            </div>
            <input
              id="cc-analytics-toggle"
              type="checkbox"
              checked={analyticsEnabled}
              onChange={(e) => setAnalyticsEnabled(e.target.checked)}
              autoFocus
              className="mt-0.5 ml-4"
            />
          </div>

          {/* Marketing */}
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <label
                htmlFor="cc-marketing-toggle"
                className={cn('font-medium text-sm', useAsaasTheming ? 'text-foreground' : '')}
              >
                {marketingLabel}
              </label>
              {categoryDescriptions.marketing && (
                <p className={cn('text-xs mt-1', useAsaasTheming && 'text-muted-foreground')}>
                  {categoryDescriptions.marketing}
                </p>
              )}
            </div>
            <input
              id="cc-marketing-toggle"
              type="checkbox"
              checked={marketingEnabled}
              onChange={(e) => setMarketingEnabled(e.target.checked)}
              className="mt-0.5 ml-4"
            />
          </div>

          {/* Preferences */}
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <label
                htmlFor="cc-preferences-toggle"
                className={cn('font-medium text-sm', useAsaasTheming ? 'text-foreground' : '')}
              >
                {preferencesLabel}
              </label>
              {categoryDescriptions.preferences && (
                <p className={cn('text-xs mt-1', useAsaasTheming && 'text-muted-foreground')}>
                  {categoryDescriptions.preferences}
                </p>
              )}
            </div>
            <input
              id="cc-preferences-toggle"
              type="checkbox"
              checked={preferencesEnabled}
              onChange={(e) => setPreferencesEnabled(e.target.checked)}
              className="mt-0.5 ml-4"
            />
          </div>
        </div>

        <div className="flex gap-3 mt-6 justify-end">
          <button
            type="button"
            onClick={closePreferences}
            className={cn(
              'px-4 py-2 rounded text-sm font-medium',
              useAsaasTheming && 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
            )}
            style={secondaryButtonStyle}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={handleSave}
            className={cn(
              'px-4 py-2 rounded text-sm font-medium',
              useAsaasTheming && 'bg-primary text-primary-foreground hover:bg-primary/90',
            )}
            style={primaryButtonStyle}
          >
            {savePreferencesLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
