'use client'
import { RowLabelProps, useRowLabel } from '@payloadcms/ui'

function extractLabelText(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>
    for (const candidate of [obj.en, obj.ar, ...Object.values(obj)]) {
      if (typeof candidate === 'string' && candidate.trim()) {
        return candidate.trim()
      }
    }
  }
  return ''
}

export const RowLabel: React.FC<RowLabelProps> = () => {
  const row = useRowLabel<any>()
  const data = row?.data
  const path = typeof row?.path === 'string' ? row.path : ''
  const num = row?.rowNumber !== undefined ? row.rowNumber + 1 : ''

  // CTA button row
  if (data?.button) {
    const ctaLabel =
      extractLabelText(data.button?.link?.label) ||
      extractLabelText(data.button?.label) ||
      'Untitled CTA'
    return <div>{`CTA ${num}: ${ctaLabel}`}</div>
  }

  const label = extractLabelText(data?.link?.label) || 'Untitled'

  // Nested 1-level dropdown menu child item
  if (path.includes('.children.')) {
    return <div>{`↳ ${num}. ${label}`}</div>
  }

  // Top-level dropdown menu (has children) vs direct link
  const childrenCount = Array.isArray(data?.children) ? data.children.length : 0
  if (childrenCount > 0) {
    const itemWord = childrenCount === 1 ? 'item' : 'items'
    return <div>{`▾ Menu ${num}: ${label} (${childrenCount} ${itemWord})`}</div>
  }

  return <div>{`Link ${num}: ${label}`}</div>
}
