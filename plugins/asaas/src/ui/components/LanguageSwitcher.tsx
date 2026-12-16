'use client'

import React from 'react'
import { ChevronDown, Globe } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/ui'
import { useLocale } from '@/essentials/providers/Locale.provider'
import type { AppLocale } from '@/essentials/providers/types'
import {
  getLocaleLabel,
  getSupportedLocales,
  normalizeToLocaleCode,
  switchLocale,
} from '@/core/utils/localeRegistry'
import { cn } from '@/core/utils/cn'

export interface LanguageSwitcherProps {
  /**
   * Restrict selectable languages to this list of codes (e.g. `['en', 'ar', 'fr']`).
   * Defaults to all registered locales in the CMS/platform.
   */
  languages?: string[]
  /**
   * Display variant:
   * - `'dropdown'`: Dropdown menu with active language trigger (default).
   * - `'segmented'`: Horizontal pill/button group.
   * - `'select'`: Simple native or styled select.
   * - `'toggle'`: Minimal single button that cycles or toggles through languages.
   */
  variant?: 'dropdown' | 'segmented' | 'toggle'
  /**
   * Whether to display the globe icon.
   * @default false
   */
  showIcon?: boolean
  /**
   * Trigger / container CSS class name.
   */
  className?: string
  /**
   * Dropdown content CSS class name.
   */
  contentClassName?: string
  /**
   * Callback fired right before switching locale.
   */
  onSelect?: (locale: string) => void
  /**
   * Whether to reload the page to refresh server components.
   * @default true
   */
  reload?: boolean
}

/**
 * Universal LanguageSwitcher component for developers.
 *
 * Can be placed anywhere in header, footer, mobile drawer, sidebar, or custom pages.
 *
 * @example
 * ```tsx
 * import { LanguageSwitcher } from '@bunyaan/asaas/ui'
 *
 * <LanguageSwitcher variant="dropdown" showIcon />
 * <LanguageSwitcher variant="segmented" />
 * <LanguageSwitcher languages={['en', 'ar']} />
 * ```
 */
export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  languages,
  variant = 'dropdown',
  showIcon = false,
  className,
  contentClassName,
  onSelect,
  reload = true,
}) => {
  const { locale: rawValue, setLocale } = useLocale()
  const currentLocale = normalizeToLocaleCode(rawValue)

  const availableLocales = React.useMemo(() => {
    const rawList =
      Array.isArray(languages) && languages.length > 0
        ? languages
        : getSupportedLocales().map((l) => l.code)

    const seen = new Set<string>()
    const result: { code: string; label: string; nativeLabel: string }[] = []

    for (const item of rawList) {
      if (!item || typeof item !== 'string') continue
      const normalized = normalizeToLocaleCode(item)
      if (!seen.has(normalized)) {
        seen.add(normalized)
        result.push({
          code: normalized,
          label: getLocaleLabel(normalized, currentLocale),
          nativeLabel: getLocaleLabel(normalized, normalized),
        })
      }
    }

    return result
  }, [languages, currentLocale])

  const handleSelect = (nextLocale: string) => {
    const normalized = normalizeToLocaleCode(nextLocale)
    if (normalized === currentLocale) return

    onSelect?.(normalized)
    if (reload) {
      // When reloading, skip setLocale() — it triggers a React re-render that
      // gets immediately interrupted by window.location.reload(), which can
      // cause hydration mismatches on the next page load.
      // switchLocale writes the same cookies and reloads directly.
      switchLocale(normalized, { reload: true })
    } else {
      setLocale(normalized as AppLocale)
    }
  }

  if (availableLocales.length === 0) return null

  if (availableLocales.length === 1) {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 text-sm text-foreground/80',
          className,
        )}
      >
        {showIcon && <Globe className="w-3.5 h-3.5 opacity-70" />}
        <span>{availableLocales[0].nativeLabel}</span>
      </span>
    )
  }

  // Segmented Pill / Button Group Variant
  if (variant === 'segmented') {
    return (
      <div
        className={cn(
          'inline-flex items-center gap-1 p-0.5 rounded-lg border border-border bg-muted/30 text-xs font-medium',
          className,
        )}
      >
        {showIcon && <Globe className="w-3.5 h-3.5 mx-1 opacity-70" />}
        {availableLocales.map((loc) => {
          const isActive = loc.code === currentLocale
          return (
            <button
              key={loc.code}
              type="button"
              onClick={() => handleSelect(loc.code)}
              className={cn(
                'px-2.5 py-1 rounded-md transition-all text-xs font-medium',
                isActive
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )}
              aria-pressed={isActive}
            >
              {loc.nativeLabel}
            </button>
          )
        })}
      </div>
    )
  }

  // Toggle button cycling through available languages
  if (variant === 'toggle') {
    const currentIndex = availableLocales.findIndex((l) => l.code === currentLocale)
    const nextLocale =
      availableLocales[(currentIndex + 1) % availableLocales.length] || availableLocales[0]

    return (
      <button
        type="button"
        onClick={() => handleSelect(nextLocale.code)}
        className={cn(
          'inline-flex items-center gap-1.5 px-2.5 py-1 text-sm font-medium rounded-md border border-border hover:bg-muted/50 transition-colors',
          className,
        )}
        aria-label={`Switch to ${nextLocale.nativeLabel}`}
        title={`Switch to ${nextLocale.nativeLabel}`}
      >
        {showIcon && <Globe className="w-4 h-4 opacity-70" />}
        <span className="font-semibold uppercase text-xs">{nextLocale.code}</span>
      </button>
    )
  }

  // Default: Dropdown Menu
  const activeLocaleObj =
    availableLocales.find((l) => l.code === currentLocale) || availableLocales[0]

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            'inline-flex items-center justify-center gap-1 text-[14px] leading-[1.2] py-0.5 text-current opacity-80 hover:opacity-100 transition-opacity min-w-[3rem]',
            className,
          )}
          aria-label="Select Language"
        >
          {showIcon && <Globe className="w-3.5 h-3.5" />}
          <span className="truncate text-center">{activeLocaleObj.nativeLabel}</span>
          <ChevronDown className="w-3 h-3 opacity-70" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="center"
        className={cn(
          'min-w-[7rem] p-0 bg-popover text-popover-foreground border border-border shadow-lg overflow-hidden',
          contentClassName,
        )}
      >
        {availableLocales.map((loc) => {
          const isActive = loc.code === currentLocale
          return (
            <DropdownMenuItem
              key={loc.code}
              onSelect={() => handleSelect(loc.code)}
              className={cn(
                'w-full cursor-pointer rounded-none px-3 py-2 text-[13px] leading-[1.2] justify-center',
                'data-[highlighted]:bg-primary/80 data-[highlighted]:text-primary-foreground focus:bg-primary/80 focus:text-primary-foreground',
                isActive && 'font-semibold',
              )}
            >
              <span className="w-full text-center">{loc.nativeLabel}</span>
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
