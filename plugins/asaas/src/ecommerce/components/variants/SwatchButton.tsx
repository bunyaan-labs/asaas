'use client'

import React from 'react'
import { cn } from '@/core'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface SwatchButtonProps {
  option: {
    label: string
    value: string
    colorValue?: string | null
    swatchImage?: { url?: string | null } | string | null
  }
  displayType: 'color' | 'size' | 'text' | 'number' | 'dropdown' | 'image'
  selected: boolean
  disabled?: boolean
  outOfStock?: boolean
  onClick: () => void
  /** sm = compact for product cards; md = full size for product detail (default) */
  size?: 'sm' | 'md'
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function SwatchButton({
  option,
  displayType,
  selected,
  disabled = false,
  outOfStock = false,
  onClick,
  size = 'md',
}: SwatchButtonProps): React.ReactElement | null {
  // Dropdown is handled at the row level as a <select>; individual buttons don't render.
  if (displayType === 'dropdown') return null

  const handleClick = () => {
    if (disabled) return
    onClick()
  }

  const label = option?.label ?? option?.value ?? ''
  const isVisuallyUnavailable = Boolean(disabled || outOfStock)
  const unavailableTitle = disabled
    ? `${label} - Unavailable`
    : outOfStock
      ? `${label} - Out of Stock`
      : undefined

  // ── Color swatch ───────────────────────────────────────────────────────────
  if (displayType === 'color') {
    const dimClass = size === 'sm' ? 'w-5 h-5' : 'w-8 h-8'
    return (
      <div className="relative">
        <button
          type="button"
          className={cn(
            'rounded-full',
            dimClass,
            selected &&
              (outOfStock
                ? 'ring-2 ring-destructive ring-offset-2 ring-offset-background'
                : 'ring-2 ring-primary ring-offset-2 ring-offset-background'),
            isVisuallyUnavailable && 'opacity-50',
            disabled ? 'cursor-not-allowed' : 'cursor-pointer',
          )}
          style={{ backgroundColor: option.colorValue || '#e5e7eb' }}
          aria-label={label}
          aria-pressed={selected}
          aria-disabled={disabled || undefined}
          data-out-of-stock={outOfStock ? 'true' : undefined}
          title={unavailableTitle ?? label}
          onClick={handleClick}
        />
        {isVisuallyUnavailable && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-px w-full rotate-45 bg-destructive" />
          </div>
        )}
      </div>
    )
  }

  // ── Image swatch ───────────────────────────────────────────────────────────
  if (displayType === 'image') {
    const imgUrl =
      option.swatchImage &&
      typeof option.swatchImage === 'object' &&
      (option.swatchImage as { url?: string | null }).url
        ? (option.swatchImage as { url?: string | null }).url
        : null
    const dimClass = size === 'sm' ? 'w-8 h-8' : 'w-12 h-12'
    return (
      <button
        type="button"
        className={cn(
          'relative rounded-lg overflow-hidden border-2 transition-colors',
          dimClass,
          selected
            ? outOfStock
              ? 'border-destructive'
              : 'border-primary'
            : 'border-border hover:border-primary/60',
          isVisuallyUnavailable && 'opacity-50',
          disabled ? 'cursor-not-allowed' : 'cursor-pointer',
        )}
        aria-label={label}
        aria-pressed={selected}
        aria-disabled={disabled || undefined}
        data-out-of-stock={outOfStock ? 'true' : undefined}
        title={unavailableTitle}
        onClick={handleClick}
      >
        {imgUrl ? (
          <img src={imgUrl} alt={label} className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-xs font-medium text-foreground">
            {label.charAt(0)}
          </span>
        )}
        {isVisuallyUnavailable && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-background/50">
            <div className="h-px w-full rotate-45 bg-destructive" />
          </div>
        )}
      </button>
    )
  }

  // ── Size pill / text button / number ──────────────────────────────────────
  // size → rounded-full pill
  // text / number → rounded-md rectangular
  const shapeClass =
    displayType === 'text' || displayType === 'number' ? 'rounded-md' : 'rounded-full'
  const extraCls = displayType === 'number' ? 'font-mono' : ''
  const textSizing =
    size === 'sm'
      ? 'text-xs px-2 py-0.5'
      : displayType === 'text'
        ? 'text-sm px-3 py-1.5'
        : 'text-sm px-3 py-1'

  return (
    <button
      type="button"
      className={cn(
        shapeClass,
        'font-medium border-2 min-w-[2rem] text-center transition-colors',
        textSizing,
        extraCls,
        selected
          ? outOfStock
            ? 'border-destructive bg-destructive/10 text-destructive line-through'
            : 'border-primary bg-primary/10 text-primary'
          : disabled
            ? 'opacity-50 cursor-not-allowed border-dashed border-border bg-card text-foreground'
            : outOfStock
              ? 'opacity-60 cursor-pointer border-dashed border-border bg-card text-muted-foreground line-through hover:border-destructive/60'
              : 'border-border bg-card text-foreground hover:border-primary/60 cursor-pointer',
      )}
      aria-label={label}
      aria-pressed={selected}
      aria-disabled={disabled || undefined}
      data-out-of-stock={outOfStock ? 'true' : undefined}
      title={unavailableTitle}
      onClick={handleClick}
    >
      {label}
    </button>
  )
}

export default SwatchButton
