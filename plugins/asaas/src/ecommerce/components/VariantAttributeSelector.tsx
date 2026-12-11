'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { cn } from '@/core'
import { VariantSwatchRow } from './variants/VariantSwatchRow'
import { computeParentInventoryFromVariants, isInStockInventory } from '../utils/inventory'
import {
  extractPopulatedVariantOptions,
  extractRefId,
  filterActiveVariantsForProduct,
  sortVariantOptionsByDefinitionOrder,
} from '../utils/variantVisibility'

// ---------------------------------------------------------------------------
// Types (external interface backwards-compatible)
// ---------------------------------------------------------------------------

export interface VariantOptionData {
  id: string
  label: string
  value: string
  colorValue?: string | null
  swatchImage?: { url?: string | null } | string | null
}

export interface VariantTypeData {
  id: string
  label: string
  name: string
  displayType?: 'text' | 'color' | 'image' | 'size' | 'number' | 'dropdown' | null
  options?: VariantOptionData[] | { docs?: VariantOptionData[] } | null
}

interface VariantDoc {
  id: string | number
  inventory?: number | null
  options?: Array<{ id: string | number } | string> | null
  [key: string]: any
}

export interface VariantSelectionState {
  selections: Record<string, string>
  selectedCount: number
  totalTypes: number
  isComplete: boolean
  matchedVariantId: string | number | null
  hasMatchingInStockVariant: boolean
  matchingInventory: number
}

export interface VariantAttributeSelectorProps {
  variantTypes: VariantTypeData[]
  variants: VariantDoc[]
  selectedVariantId: string | number | null
  onVariantSelect: (variantId: string | number | null) => void
  onSelectionStateChange?: (state: VariantSelectionState) => void
  className?: string
}

// ---------------------------------------------------------------------------
// Pure helpers — exported for unit testing and shared availability logic
// ---------------------------------------------------------------------------

function getTypeOptions(type: VariantTypeData): VariantOptionData[] {
  return sortVariantOptionsByDefinitionOrder(
    extractPopulatedVariantOptions<VariantOptionData>(type.options),
  )
}

function getNormalizedVariantOptionIds(variant: VariantDoc): string[] {
  const rawOpts = Array.isArray(variant?.options) ? variant.options : []
  const ids: string[] = []
  for (const o of rawOpts) {
    const id = extractRefId(o)
    if (id) ids.push(id)
  }
  return ids
}

function getVariantOptionForType(
  variant: VariantDoc,
  typeId: string,
  optionToTypeMap: Record<string, string>,
): string | undefined {
  return getNormalizedVariantOptionIds(variant).find((optId) => optionToTypeMap[optId] === typeId)
}

function variantMatchesSelections(
  variant: VariantDoc,
  selections: Record<string, string>,
  optionToTypeMap: Record<string, string>,
  excludeTypeId?: string,
): boolean {
  for (const [typeId, optionId] of Object.entries(selections)) {
    if (excludeTypeId !== undefined && typeId === excludeTypeId) continue
    if (getVariantOptionForType(variant, typeId, optionToTypeMap) !== optionId) return false
  }
  return true
}

/**
 * Returns the set of option IDs belonging to `typeId` that participate in at least
 * one in-stock variant (`inventory > 0` or `-1` unlimited) matching all OTHER active selections.
 */
export function getInStockOptionIdsForType(
  typeId: string,
  selections: Record<string, string>,
  variants: readonly VariantDoc[],
  optionToTypeMap: Record<string, string>,
): Set<string> {
  const available = new Set<string>()
  for (const variant of variants) {
    if (!isInStockInventory(variant.inventory)) continue
    if (variantMatchesSelections(variant, selections, optionToTypeMap, typeId)) {
      const optId = getVariantOptionForType(variant, typeId, optionToTypeMap)
      if (optId) available.add(optId)
    }
  }
  return available
}

/**
 * Computes the complete or partial attribute-selection state, including the matched
 * variant (when all variation types are selected) and accurate stock availability.
 */
export function computeVariantSelectionState(
  selections: Record<string, string>,
  sortedTypes: readonly VariantTypeData[],
  variants: readonly VariantDoc[],
  optionToTypeMap: Record<string, string>,
): VariantSelectionState {
  const selectedEntries = Object.entries(selections).filter(([, optId]) => Boolean(optId))
  const selectedCount = selectedEntries.length
  const totalTypes = sortedTypes.length
  const isComplete = totalTypes > 0 && selectedCount === totalTypes

  const matchingVariants =
    selectedCount === 0
      ? [...variants]
      : variants.filter((variant) => variantMatchesSelections(variant, selections, optionToTypeMap))

  const matchedVariant = isComplete ? matchingVariants[0] : undefined
  const hasMatchingInStockVariant = isComplete
    ? Boolean(matchedVariant && isInStockInventory(matchedVariant.inventory))
    : matchingVariants.some((v) => isInStockInventory(v.inventory))

  let matchingInventory: number
  if (matchedVariant) {
    matchingInventory = matchedVariant.inventory ?? -1
  } else if (isComplete || matchingVariants.length === 0) {
    matchingInventory = 0
  } else {
    matchingInventory = computeParentInventoryFromVariants(matchingVariants)
  }

  return {
    selections,
    selectedCount,
    totalTypes,
    isComplete,
    matchedVariantId: matchedVariant?.id ?? null,
    hasMatchingInStockVariant,
    matchingInventory,
  }
}

// ---------------------------------------------------------------------------
// Component (external interface unchanged)
// ---------------------------------------------------------------------------

export function VariantAttributeSelector({
  variantTypes,
  variants: rawVariants,
  selectedVariantId,
  onVariantSelect,
  onSelectionStateChange,
  className,
}: VariantAttributeSelectorProps) {
  const variants = useMemo(
    () => filterActiveVariantsForProduct(rawVariants, variantTypes),
    [rawVariants, variantTypes],
  )
  // Preserve the exact variation-type priority order selected on the product document
  // (`First Sort by` -> `Second Sort by` -> ... stored in `product.variantTypes`).
  const sortedTypes = useMemo(() => {
    const seen = new Set<string>()
    const deduped: VariantTypeData[] = []
    for (const vt of variantTypes) {
      if (!vt || typeof vt !== 'object') continue
      const id = extractRefId(vt) ?? String(vt.id ?? '')
      if (!id || seen.has(id)) continue
      seen.add(id)
      deduped.push({ ...vt, id })
    }
    return deduped
  }, [variantTypes])

  // Record<optionId, typeId> built from all types' options
  const optionToTypeMap = useMemo<Record<string, string>>(() => {
    const map: Record<string, string> = {}
    for (const type of sortedTypes) {
      for (const opt of getTypeOptions(type)) {
        const optId = extractRefId(opt) ?? String(opt.id ?? '')
        if (optId) map[optId] = type.id
      }
    }
    return map
  }, [sortedTypes])

  const [selections, setSelections] = useState<Record<string, string>>({})
  const lastEmittedVariantIdRef = useRef<string | null>(
    selectedVariantId != null ? String(selectedVariantId) : null,
  )
  const onSelectionStateChangeRef = useRef(onSelectionStateChange)
  onSelectionStateChangeRef.current = onSelectionStateChange

  // Init / sync selections ONLY from external selectedVariantId changes (avoid wiping
  // partial/uncreated-combination selections when this component itself emits null)
  useEffect(() => {
    const incomingId = selectedVariantId != null ? String(selectedVariantId) : null
    if (incomingId === lastEmittedVariantIdRef.current) {
      return
    }
    lastEmittedVariantIdRef.current = incomingId

    if (selectedVariantId == null) {
      setSelections({})
      return
    }
    const variant = variants.find((v) => String(v.id) === incomingId)
    if (!variant) return

    const next: Record<string, string> = {}
    for (const optId of getNormalizedVariantOptionIds(variant)) {
      const typeId = optionToTypeMap[optId]
      if (typeId) next[typeId] = optId
    }
    setSelections(next)
  }, [selectedVariantId, variants, optionToTypeMap])

  // Keep parent callers synchronized when external props/selections change
  useEffect(() => {
    const cb = onSelectionStateChangeRef.current
    if (!cb) return
    cb(computeVariantSelectionState(selections, sortedTypes, variants, optionToTypeMap))
  }, [selections, sortedTypes, variants, optionToTypeMap])

  // Toggle behavior — clicking the same option deselects it; out-of-stock swatches
  // remain clickable so customers can inspect combinations or switch freely.
  const handleSelectOption = (typeId: string, optionId: string) => {
    const next = { ...selections }
    if (next[typeId] === optionId) {
      delete next[typeId]
    } else {
      next[typeId] = optionId
    }
    const nextState = computeVariantSelectionState(next, sortedTypes, variants, optionToTypeMap)
    lastEmittedVariantIdRef.current =
      nextState.matchedVariantId != null ? String(nextState.matchedVariantId) : null
    setSelections(next)
    onVariantSelect(nextState.matchedVariantId)
    onSelectionStateChangeRef.current?.(nextState)
  }

  // ---------------------------------------------------------------------------
  // Render — uses VariantSwatchRow (which uses SwatchButton) for each type
  // ---------------------------------------------------------------------------

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      {sortedTypes.map((type) => {
        const opts = getTypeOptions(type).map((opt) => ({
          ...opt,
          id: extractRefId(opt) ?? String(opt.id ?? ''),
        }))
        const selectedOptId = selections[type.id]

        // Map between option.id (used internally) and option.value (used by VariantSwatchRow)
        const selectedOptValue = opts.find((o) => o.id === selectedOptId)?.value ?? null
        const inStockOptionIds = getInStockOptionIdsForType(
          type.id,
          selections,
          variants,
          optionToTypeMap,
        )
        const outOfStockValues = opts
          .filter((o) => !inStockOptionIds.has(o.id))
          .map((o) => o.value)

        const handleRowSelect = (optValue: string) => {
          const opt = opts.find((o) => o.value === optValue)
          if (opt) handleSelectOption(type.id, opt.id)
        }

        return (
          <VariantSwatchRow
            key={type.id}
            variantType={{
              id: type.id,
              label: type.label,
              displayType: (type.displayType ?? 'text') as
                'color' | 'size' | 'text' | 'number' | 'dropdown' | 'image',
              options: opts,
            }}
            selectedValue={selectedOptValue}
            outOfStockValues={outOfStockValues}
            onSelect={handleRowSelect}
            showLabel
            size="md"
          />
        )
      })}
    </div>
  )
}

export default VariantAttributeSelector
