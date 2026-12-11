'use client'
import React from 'react'
import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../ui/select'
import { useLocale } from '../../hooks/useLocale'

export type FilterOption = { id: string; title: string }

export interface SelectFilterProps {
  paramKey: string
  options: FilterOption[]
  placeholder?: string
  defaultValue?: string
}

export function SelectFilter({
  paramKey,
  options,
  placeholder = 'Select...',
  defaultValue = 'all',
}: SelectFilterProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { dir } = useLocale()

  const currentValue = searchParams.get(paramKey) || defaultValue

  const handleValueChange = (val: string) => {
    const params = new URLSearchParams(searchParams.toString())
    if (val && val !== defaultValue) {
      params.set(paramKey, val)
    } else {
      params.delete(paramKey)
    }

    const qs = params.toString()
    router.replace(`${pathname}${qs ? `?${qs}` : ''}`, { scroll: false })
  }

  if (!options || options.length === 0) return null

  return (
    <div dir={dir}>
      <Select value={currentValue} onValueChange={handleValueChange}>
        <SelectTrigger className="w-full sm:w-[220px]">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={defaultValue}>{placeholder}</SelectItem>
          {options.map((opt) => (
            <SelectItem key={opt.id} value={opt.id}>
              {opt.title}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
