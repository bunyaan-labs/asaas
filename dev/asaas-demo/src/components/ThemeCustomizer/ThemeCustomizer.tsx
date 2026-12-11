'use client'

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react'
import {
  Button,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  useLocale,
  useTheme,
} from '@bunyaan/asaas/ui'
import {
  THEME_CSS_STORAGE_KEY,
  THEME_OVERRIDE_STYLE_ID,
  THEME_PRESET_STORAGE_KEY,
  type DemoThemePreset,
} from './constants'

function applyThemeOverrideStyle(css: string | null) {
  if (typeof document === 'undefined') return

  let styleEl = document.getElementById(THEME_OVERRIDE_STYLE_ID) as HTMLStyleElement | null

  if (!css) {
    styleEl?.remove()
    return
  }

  if (!styleEl) {
    styleEl = document.createElement('style')
    styleEl.id = THEME_OVERRIDE_STYLE_ID
    document.head.appendChild(styleEl)
  }

  if (styleEl.textContent !== css) {
    styleEl.textContent = css
  }
}

function PaletteIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="13.5" cy="6.5" r=".5" fill="currentColor" />
      <circle cx="17.5" cy="10.5" r=".5" fill="currentColor" />
      <circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />
      <circle cx="6.5" cy="12.5" r=".5" fill="currentColor" />
      <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" />
    </svg>
  )
}

function SunIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.93 4.93 1.41 1.41" />
      <path d="m17.66 17.66 1.41 1.41" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m6.34 17.66-1.41 1.41" />
      <path d="m19.07 4.93-1.41 1.41" />
    </svg>
  )
}

function MoonIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  )
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  )
}

function RotateCcwIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
    </svg>
  )
}

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect

export interface ThemeCustomizerProps {
  presets: DemoThemePreset[]
}

export const ThemeCustomizer: React.FC<ThemeCustomizerProps> = ({ presets }) => {
  const { isDark, setThemeMode } = useTheme()
  const { dir, locale } = useLocale()
  const isRtl = dir === 'rtl'
  const isAr = locale === 'ar'

  const [open, setOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null)

  const presetMap = useMemo(() => new Map(presets.map((p) => [p.key, p])), [presets])

  // Restore persisted user theme immediately on mount
  useIsomorphicLayoutEffect(() => {
    setMounted(true)
    try {
      const savedPreset = window.localStorage.getItem(THEME_PRESET_STORAGE_KEY)
      const matched = savedPreset ? presetMap.get(savedPreset) : undefined
      if (matched) {
        setSelectedPreset(matched.key)
        window.localStorage.setItem(THEME_CSS_STORAGE_KEY, matched.css)
        applyThemeOverrideStyle(matched.css)
      }
    } catch {
      // Ignore storage access errors in restricted environments
    }
  }, [presetMap])

  // Ensure the override style tag stays present across router.refresh() / auth transitions
  useEffect(() => {
    if (!selectedPreset) return
    const matched = presetMap.get(selectedPreset)
    if (matched) {
      applyThemeOverrideStyle(matched.css)
    }
  })

  const handleSelectTheme = useCallback((preset: DemoThemePreset) => {
    applyThemeOverrideStyle(preset.css)
    setSelectedPreset(preset.key)

    try {
      window.localStorage.setItem(THEME_PRESET_STORAGE_KEY, preset.key)
      window.localStorage.setItem(THEME_CSS_STORAGE_KEY, preset.css)
    } catch {
      // Ignore storage access errors
    }
  }, [])

  const handleResetTheme = useCallback(() => {
    applyThemeOverrideStyle(null)
    setSelectedPreset(null)

    try {
      window.localStorage.removeItem(THEME_PRESET_STORAGE_KEY)
      window.localStorage.removeItem(THEME_CSS_STORAGE_KEY)
    } catch {
      // Ignore storage access errors
    }
  }, [])

  const initScript = `(function(){try{var c=localStorage.getItem('${THEME_CSS_STORAGE_KEY}');if(c){var s=document.getElementById('${THEME_OVERRIDE_STYLE_ID}');if(!s){s=document.createElement('style');s.id='${THEME_OVERRIDE_STYLE_ID}';document.head.appendChild(s);}s.textContent=c;}}catch(e){}})();`

  return (
    <>
      {/* Prevent flash of default theme on initial load when user has a saved preset */}
      <script dangerouslySetInnerHTML={{ __html: initScript }} />

      {/* Floating "Try another theme" Trigger Button (opposite side from Admin Edit & Cart, above the floating cookie consent button) */}
      <div className={`fixed bottom-20 z-40 ${isRtl ? 'right-6' : 'left-6'}`} dir={dir}>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={isAr ? 'جرب لون آخر' : 'Try another style'}
          className="group inline-flex items-center gap-2.5 rounded-full border border-border bg-card/95 px-4 py-2.5 text-sm font-semibold text-foreground shadow-lg backdrop-blur-md transition-all duration-200 hover:scale-[1.03] hover:border-primary/50 hover:shadow-xl active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span
            className="flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition-transform duration-200 group-hover:rotate-12"
            aria-hidden="true"
          >
            <PaletteIcon className="size-3.5" />
          </span>
          <span>{isAr ? 'جرب نمط آخر' : 'Try another style'}</span>
          <span
            className="size-2.5 rounded-full border border-border/60 bg-accent"
            aria-hidden="true"
          />
        </button>
      </div>

      {/* Theme Customizer Drawer */}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side={isRtl ? 'right' : 'left'}
          className="flex w-full flex-col gap-0 p-0 sm:max-w-md"
          dir={dir}
        >
          <SheetHeader className="border-b border-border px-6 py-5">
            <div className="flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <PaletteIcon className="size-4" />
              </span>
              <div>
                <SheetTitle className="text-lg font-bold">
                  {isAr ? 'تخصيص المظهر' : 'Make it Yours'}
                </SheetTitle>
                <SheetDescription className="text-xs text-muted-foreground">
                  {isAr
                    ? 'اختر لوحة الألوان المفضلة لديك. يتم تطبيق التغييرات عليك فقط في هذا المتصفح.'
                    : 'Pick a color theme for your session. Changes apply only to you.'}
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>

          <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
            {/* Appearance Mode (Light / Dark) */}
            <div className="space-y-2.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {isAr ? 'وضع العرض' : 'Appearance'}
              </span>
              <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-muted/40 p-1">
                <button
                  type="button"
                  onClick={() => setThemeMode('light')}
                  className={`inline-flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-all ${
                    mounted && !isDark
                      ? 'bg-background text-foreground shadow-sm ring-1 ring-border'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <SunIcon className="size-4" />
                  <span>{isAr ? 'فاتح' : 'Light'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setThemeMode('dark')}
                  className={`inline-flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-all ${
                    mounted && isDark
                      ? 'bg-background text-foreground shadow-sm ring-1 ring-border'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <MoonIcon className="size-4" />
                  <span>{isAr ? 'داكن' : 'Dark'}</span>
                </button>
              </div>
            </div>

            {/* Color Themes Grid */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {isAr ? 'لوحات الألوان' : 'Color Themes'}
                </span>
                <span className="text-xs text-muted-foreground">
                  {presets.length} {isAr ? 'ثيم' : 'themes'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {presets.map((preset) => {
                  const isSelected = mounted && selectedPreset === preset.key
                  const previewColors = mounted && isDark ? preset.darkColors : preset.lightColors

                  const [primary, secondary, accent, background, surface] = previewColors

                  return (
                    <button
                      key={preset.key}
                      type="button"
                      onClick={() => handleSelectTheme(preset)}
                      aria-pressed={isSelected}
                      className={`group relative flex flex-col overflow-hidden rounded-xl border p-2.5 text-start transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        isSelected
                          ? 'border-primary bg-primary/5 ring-2 ring-primary/25'
                          : 'border-border bg-card hover:border-primary/40 hover:bg-muted/30'
                      }`}
                    >
                      {/* Color Swatch Bar */}
                      <div className="mb-2.5 flex h-9 w-full overflow-hidden rounded-lg border border-black/10 dark:border-white/10">
                        <span className="flex-[2]" style={{ backgroundColor: primary }} />
                        <span className="flex-[1.2]" style={{ backgroundColor: secondary }} />
                        <span className="flex-1" style={{ backgroundColor: accent }} />
                        <span className="flex-1" style={{ backgroundColor: background }} />
                        <span className="flex-1" style={{ backgroundColor: surface }} />
                      </div>

                      {/* Theme Name + Active Checkmark */}
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="truncate text-xs font-semibold text-foreground">
                          {preset.label}
                        </span>
                        {isSelected && (
                          <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                            <CheckIcon className="size-2.5" />
                          </span>
                        )}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          <SheetFooter className="border-t border-border px-6 py-4 sm:justify-between">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleResetTheme}
              disabled={!mounted || !selectedPreset}
              className="gap-1.5"
            >
              <RotateCcwIcon className="size-3.5" />
              <span>{isAr ? 'استعادة الافتراضي' : 'Reset to Default'}</span>
            </Button>
            <Button type="button" size="sm" onClick={() => setOpen(false)}>
              {isAr ? 'تم' : 'Done'}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </>
  )
}
