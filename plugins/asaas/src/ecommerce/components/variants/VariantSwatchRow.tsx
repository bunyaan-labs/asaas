'use client'

import React from 'react'
import { SwatchButton } from './SwatchButton'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface VariantSwatchRowOption {
  id: string
  label: string
  value: string
  colorValue?: string | null
  swatchImage?: { url?: string | null } | string | null
}

export interface VariantSwatchRowProps {
  variantType: {
    id: string
    label: string
    displayType: 'color' | 'size' | 'text' | 'number' | 'dropdown' | 'image'
    options: Array<VariantSwatchRowOption>
  }
  /**
   * The `value` of the currently selected option (matches `option.value`).
   * Pass `null` for no selection (e.g. read-only previews on product cards).
   */
  selectedValue: string | null
  /**
   * Array of option `value` strings that should be shown as unavailable / disabled (unclickable).
   */
  disabledValues?: string[]
  /**
   * Array of option `value` strings that lead only to out-of-stock variants under current selections,
   * rendered with out-of-stock visual cues while remaining clickable to switch combinations.
   */
  outOfStockValues?: string[]
  /**
   * Called with the selected option's `value` when the user clicks a swatch.
   */
  onSelect: (value: string) => void
  /** Whether to render the type label above the swatches. Defaults to true. */
  showLabel?: boolean
  /** sm = compact for product cards; md = full size for product detail (default) */
  size?: 'sm' | 'md'
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function VariantSwatchRow({
  variantType,
  selectedValue,
  disabledValues = [],
  outOfStockValues = [],
  onSelect,
  showLabel = true,
  size = 'md',
}: VariantSwatchRowProps) {
  const { label, displayType, options } = variantType
  const selectedOpt = options.find((o) => o.value === selectedValue)

  return (
    <div className="flex flex-col gap-2">
      {showLabel && (
        <p className="text-sm font-semibold text-foreground">
          {label}:
          {selectedOpt && (
            <span className="font-normal text-muted-foreground"> {selectedOpt.label}</span>
          )}
        </p>
      )}

      {displayType === 'dropdown' ? (
        // Dropdown renders a <select> rather than individual swatch buttons
        <select
          value={selectedValue || ''}
          onChange={(e) => e.target.value && onSelect(e.target.value)}
          className="rounded-lg border border-border bg-card text-foreground px-3 py-1.5 text-sm w-fit"
          aria-label={label}
        >
          <option value="">Select {label}...</option>
          {options.map((opt, idx) => {
            const isDisabled = disabledValues.includes(opt.value)
            const isOutOfStock = outOfStockValues.includes(opt.value)
            return (
              <option
                key={
                  opt?.id != null
                    ? `${String(opt.id)}-${idx}`
                    : `${String(opt?.value ?? 'opt')}-${idx}`
                }
                value={opt.value}
                disabled={isDisabled}
              >
                {opt.label}
                {isDisabled ? ' (Unavailable)' : isOutOfStock ? ' (Out of Stock)' : ''}
              </option>
            )
          })}
        </select>
      ) : (
        <div className="flex flex-wrap gap-2">
          {options.map((opt, idx) => (
            <SwatchButton
              key={
                opt?.id != null
                  ? `${String(opt.id)}-${idx}`
                  : `${String(opt?.value ?? 'opt')}-${idx}`
              }
              option={opt}
              displayType={displayType}
              selected={selectedValue === opt.value}
              disabled={disabledValues.includes(opt.value)}
              outOfStock={outOfStockValues.includes(opt.value)}
              onClick={() => onSelect(opt.value)}
              size={size}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default VariantSwatchRow
