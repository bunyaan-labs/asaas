'use client'
import React from 'react'
import { useVirtualBackground } from '../../hooks/useVirtualBackground'
import { useLiveKitLocale } from '../i18n'
import type { LiveKitLocale } from '../i18n'
import { lkTheme } from '../theme'

export interface BackgroundOption {
  id: string
  label: string
  imageUrl: string
  thumbnailUrl?: string
}

export interface VirtualBackgroundSelectorProps {
  /** Additional background images (e.g. from Payload CMS media) */
  customBackgrounds?: BackgroundOption[]
  className?: string
  style?: React.CSSProperties
  locale?: LiveKitLocale
}

const BUILT_IN: BackgroundOption[] = [
  { id: 'office', label: 'Office', imageUrl: 'https://images.unsplash.com/photo-1497366216548-37526070297c?w=1280&q=80' },
  { id: 'nature', label: 'Nature', imageUrl: 'https://images.unsplash.com/photo-1501854140801-50d01698950b?w=1280&q=80' },
  { id: 'abstract', label: 'Abstract', imageUrl: 'https://images.unsplash.com/photo-1557682250-33bd709cbe85?w=1280&q=80' },
]

export function VirtualBackgroundSelector({
  customBackgrounds = [],
  className,
  style,
  locale,
}: VirtualBackgroundSelectorProps) {
  const { t, dir, locale: resolvedLocale } = useLiveKitLocale(locale)
  const isAr = resolvedLocale === 'ar'
  const {
    isSupported,
    mode,
    blurRadius,
    backgroundImageUrl,
    setBackgroundBlur,
    setBackgroundImage,
    disableBackground,
  } = useVirtualBackground()

  if (!isSupported) {
    return (
      <p style={{ color: lkTheme.textMuted, fontSize: 12 }}>
        {isAr
          ? 'تتطلب الخلفيات الافتراضية متصفحاً حديثاً يدعم WebAssembly.'
          : 'Virtual backgrounds require a modern browser with WebAssembly support.'}
      </p>
    )
  }

  const allBackgrounds = [...BUILT_IN, ...customBackgrounds]

  return (
    <div
      dir={dir}
      className={className}
      style={{ color: lkTheme.text, ...style }}
    >
      <div style={{ fontSize: 12, fontWeight: 700, color: lkTheme.textMuted, marginBlockEnd: 10 }}>
        {t.virtualBackground.toUpperCase()}
      </div>

      {/* Options row */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {/* None */}
        <BgOption
          label={isAr ? 'بدون' : 'None'}
          isActive={mode === 'none'}
          onClick={() => void disableBackground()}
          thumbnail={null}
        />

        {/* Blur */}
        <BgOption
          label={isAr ? 'ضبابي' : 'Blur'}
          isActive={mode === 'blur'}
          onClick={() => void setBackgroundBlur(blurRadius)}
          thumbnail={null}
          icon="💨"
        />

        {/* Image options */}
        {allBackgrounds.map((bg) => (
          <BgOption
            key={bg.id}
            label={bg.label}
            isActive={mode === 'image' && backgroundImageUrl === bg.imageUrl}
            onClick={() => void setBackgroundImage(bg.imageUrl)}
            thumbnail={bg.thumbnailUrl ?? bg.imageUrl}
          />
        ))}
      </div>

      {/* Blur intensity slider */}
      {mode === 'blur' && (
        <div style={{ marginBlockStart: 12 }}>
          <label style={{ fontSize: 11, color: lkTheme.textMuted, display: 'block', marginBlockEnd: 4 }}>
            {isAr ? `شدة الضبابية: ${blurRadius}` : `Blur intensity: ${blurRadius}`}
          </label>
          <input
            type="range"
            min={3}
            max={25}
            value={blurRadius}
            onChange={(e) => void setBackgroundBlur(Number(e.target.value))}
            style={{ width: '100%', accentColor: lkTheme.primary }}
          />
        </div>
      )}
    </div>
  )
}

function BgOption({
  label,
  isActive,
  onClick,
  thumbnail,
  icon,
}: {
  label: string
  isActive: boolean
  onClick: () => void
  thumbnail: string | null
  icon?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={isActive}
      style={{
        width: 72,
        height: 48,
        borderRadius: 8,
        border: isActive ? `2px solid ${lkTheme.primary}` : `2px solid ${lkTheme.border}`,
        backgroundColor: thumbnail ? undefined : lkTheme.surfaceSubtle,
        backgroundImage: thumbnail ? `url(${thumbnail})` : undefined,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: lkTheme.text,
        fontSize: icon ? 22 : 11,
        fontWeight: isActive ? 700 : 400,
        overflow: 'hidden',
        position: 'relative',
        flexShrink: 0,
      }}
    >
      {!thumbnail && (icon ?? label)}
      {isActive && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: 'rgba(79,70,229,0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <span style={{ fontSize: 16 }}>✓</span>
        </div>
      )}
    </button>
  )
}
