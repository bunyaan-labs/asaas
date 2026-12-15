'use client'

import React, { useMemo } from 'react'
import { cn } from '@/core'
import { getPrimaryVariantTypePreview } from '../../utils/variantVisibility'
import type { VariantOptionData, VariantTypeData } from '../VariantAttributeSelector'
import { SwatchButton } from './SwatchButton'

export interface PrimaryVariantPreviewProps {
  /** Product's ordered `variantTypes` field (first entry determines what renders) */
  variantTypes?: VariantTypeData[] | { docs?: VariantTypeData[] | null } | null
  /** Maximum number of swatches/chips to display before showing overflow count (default: 4) */
  maxOptions?: number
  /** Whether to render the variation type label above the options (default: true) */
  showLabel?: boolean
  /** Swatch size (default: 'sm') */
  size?: 'sm' | 'md'
  /** Optional click handler when a preview swatch/chip is clicked */
  onOptionClick?: (option: VariantOptionData) => void
  /** Custom formatter for the overflow indicator (defaults to `+{count} more`) */
  moreLabel?: (count: number) => string
  className?: string
}

/**
 * Renders a compact preview of a product's FIRST selected variation type
 * (matching the admin-configured order in `product.variantTypes`), regardless
 * of whether that type is `color`, `size`, `text`, `number`, `image`, or `dropdown`.
 *
 * Exported by `@bunyaan/asaas/ecommerce` so developers can reuse it inside
 * custom product cards or storefront grids.
 */
export function PrimaryVariantPreview({
  variantTypes,
  maxOptions = 4,
  showLabel = true,
  size = 'sm',
  onOptionClick,
  moreLabel,
  className,
}: PrimaryVariantPreviewProps): React.ReactElement | null {
  const preview = useMemo(
    () =>
      getPrimaryVariantTypePreview<VariantTypeData, VariantOptionData>(variantTypes, {
        maxOptions,
      }),
    [variantTypes, maxOptions],
  )

  if (!preview || preview.visibleOptions.length === 0) return null

  const { variantType, visibleOptions, extraCount, displayType } = preview

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      {showLabel && variantType.label && (
        <span className="text-[11px] font-semibold text-muted-foreground">
          {variantType.label}:
        </span>
      )}
      <div className="flex flex-wrap items-center gap-1.5">
        {visibleOptions.map((opt, idx) => (
          <SwatchButton
            key={
              opt.id != null
                ? `${String(opt.id)}-${idx}`
                : `${String(opt.value ?? 'opt')}-${idx}`
            }
            option={opt}
            displayType={displayType}
            selected={false}
            onClick={() => onOptionClick?.(opt)}
            size={size}
          />
        ))}
        {extraCount > 0 && (
          <span className="text-xs text-muted-foreground font-medium">
            {moreLabel ? moreLabel(extraCount) : `+${extraCount} more`}
          </span>
        )}
      </div>
    </div>
  )
}

export default PrimaryVariantPreview

