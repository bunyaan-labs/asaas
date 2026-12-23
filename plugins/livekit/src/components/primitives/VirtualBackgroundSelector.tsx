'use client'
import React from 'react'
import { useVirtualBackground } from '../../hooks/useVirtualBackground'
import type { VirtualBackgroundMode } from '../../hooks/useVirtualBackground'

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
}: VirtualBackgroundSelectorProps) {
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
      <p style={{ color: '#64748b', fontSize: 12 }}>
        Virtual backgrounds require a modern browser with WebAssembly support.
      </p>
    )
  }

  const allBackgrounds = [...BUILT_IN, ...customBackgrounds]

  return (
    <div
      className={className}
      style={{ color: '#e2e8f0', ...style }}
    >
      <div style={{ fontSize: 12, fontWeight: 700, color: '#94a3b8', marginBottom: 10 }}>
        VIRTUAL BACKGROUND
      </div>

      {/* Options row */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {/* None */}
        <BgOption
          label="None"
          isActive={mode === 'none'}
          onClick={() => void disableBackground()}
          thumbnail={null}
        />

        {/* Blur */}
        <BgOption
          label="Blur"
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
        <div style={{ marginTop: 12 }}>
          <label style={{ fontSize: 11, color: '#94a3b8', display: 'block', marginBottom: 4 }}>
            Blur intensity: {blurRadius}
          </label>
          <input
            type="range"
            min={3}
            max={25}
            value={blurRadius}
            onChange={(e) => void setBackgroundBlur(Number(e.target.value))}
            style={{ width: '100%', accentColor: '#4f46e5' }}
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
      style={{
        width: 72,
        height: 48,
        borderRadius: 8,
        border: isActive ? '2px solid #4f46e5' : '2px solid rgba(255,255,255,0.1)',
        backgroundColor: thumbnail ? undefined : 'rgba(255,255,255,0.06)',
        backgroundImage: thumbnail ? `url(${thumbnail})` : undefined,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#fff',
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
