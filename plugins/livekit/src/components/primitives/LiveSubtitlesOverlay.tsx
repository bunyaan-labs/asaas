'use client'
import React from 'react'
import { useLiveSubtitles } from '../../hooks/useLiveSubtitles'
import type { SubtitleLocale } from '../../hooks/useLiveSubtitles'
import { useLiveKitLocale } from '../i18n'
import { lkTheme } from '../theme'

export interface LiveSubtitlesOverlayProps {
  /** Default language to display captions in */
  locale?: SubtitleLocale
  /** Show language switcher (en / ar) */
  showLanguageSwitcher?: boolean
  /** Font size in px */
  fontSize?: number
  /** Background opacity 0-1 */
  backgroundOpacity?: number
  className?: string
  style?: React.CSSProperties
}

export function LiveSubtitlesOverlay({
  locale = 'en',
  showLanguageSwitcher = true,
  fontSize = 18,
  backgroundOpacity = 0.75,
  className,
  style,
}: LiveSubtitlesOverlayProps) {
  const { currentCaption, activeLanguage, setLanguage, isAgentConnected } =
    useLiveSubtitles(locale)
  const { t } = useLiveKitLocale(activeLanguage === 'ar' ? 'ar' : 'en')

  const isRtl = activeLanguage === 'ar'

  if (!isAgentConnected && !currentCaption) return null

  return (
    <div
      role="region"
      aria-label={t.subtitles}
      className={className}
      style={{
        position: 'absolute',
        bottom: 70,
        left: '50%',
        transform: 'translateX(-50%)',
        maxWidth: '80%',
        width: 'max-content',
        textAlign: 'center',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 8,
        pointerEvents: 'none',
        ...style,
      }}
    >
      {/* Language switcher */}
      {showLanguageSwitcher && (
        <div
          style={{
            display: 'flex',
            gap: 4,
            pointerEvents: 'auto',
            backgroundColor: `rgba(0,0,0,${backgroundOpacity * 0.6})`,
            borderRadius: 20,
            padding: '2px 6px',
          }}
        >
          {(['en', 'ar'] as SubtitleLocale[]).map((lang) => (
            <button
              key={lang}
              type="button"
              aria-pressed={activeLanguage === lang}
              onClick={() => setLanguage(lang)}
              style={{
                padding: '3px 10px',
                borderRadius: 14,
                border: 'none',
                fontSize: 11,
                fontWeight: activeLanguage === lang ? 700 : 400,
                backgroundColor:
                  activeLanguage === lang ? lkTheme.surfaceSubtle : 'transparent',
                color: lkTheme.overlayText,
                cursor: 'pointer',
              }}
            >
              {lang === 'ar' ? 'العربية' : 'English'}
            </button>
          ))}
        </div>
      )}

      {/* Caption text */}
      {currentCaption && (
        <div
          dir={isRtl ? 'rtl' : 'ltr'}
          aria-live="polite"
          style={{
            backgroundColor: `rgba(0,0,0,${backgroundOpacity})`,
            color: lkTheme.overlayText,
            padding: '8px 16px',
            borderRadius: 8,
            fontSize,
            lineHeight: 1.5,
            fontFamily: isRtl ? "'Noto Sans Arabic', system-ui, sans-serif" : 'system-ui, sans-serif',
            maxWidth: '100%',
            wordBreak: 'break-word',
          }}
        >
          {currentCaption.text}
        </div>
      )}

      {/* Agent not connected notice */}
      {isAgentConnected && !currentCaption && (
        <div
          style={{
            backgroundColor: `rgba(0,0,0,${backgroundOpacity * 0.5})`,
            color: lkTheme.overlayTextMuted,
            padding: '4px 12px',
            borderRadius: 6,
            fontSize: 12,
          }}
        >
          {activeLanguage === 'ar' ? 'جارٍ الاستماع…' : 'Listening for speech…'}
        </div>
      )}
    </div>
  )
}
