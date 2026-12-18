'use client'

import React from 'react'
import { ChevronDown } from 'lucide-react'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/ui'

import { useLocale } from '@/essentials/providers/Locale.provider'
import {
  getLocaleLabel,
  getSupportedLocales,
  normalizeToLocaleCode,
  switchLocale,
} from '../../../../core/utils/localeRegistry'

export const LanguageMenu: React.FC<{
  languages?: string[]
  triggerClassName?: string
  contentClassName?: string
  onSelect?: () => void
}> = ({ languages, triggerClassName, contentClassName, onSelect }) => {
  const { locale: rawValue } = useLocale()
  const value = normalizeToLocaleCode(rawValue)

  const availableLocales = React.useMemo(() => {
    const rawList =
      Array.isArray(languages) && languages.length > 0
        ? languages
        : getSupportedLocales().map((l) => l.code)

    const seen = new Set<string>()
    const result: string[] = []

    for (const item of rawList) {
      if (!item || typeof item !== 'string') continue
      const normalized = normalizeToLocaleCode(item)
      if (!seen.has(normalized)) {
        seen.add(normalized)
        result.push(normalized)
      }
    }

    return result
  }, [languages])

  if (availableLocales.length === 0) return null

  if (availableLocales.length === 1) {
    return (
      <span
        className={`w-full flex items-center justify-center text-[14px] leading-[1.2] py-0.5 text-current opacity-80 min-w-[3rem] ${
          triggerClassName ?? ''
        }`}
      >
        {getLocaleLabel(availableLocales[0], availableLocales[0])}
      </span>
    )
  }

  const onChange = (next: string) => {
    const code = normalizeToLocaleCode(next)
    onSelect?.()
    switchLocale(code, { reload: true })
  }

  const activeLabel = getLocaleLabel(value, value) || value?.toUpperCase()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className={`flex items-center justify-center gap-1 text-[14px] leading-[1.2] py-0.5 text-current opacity-80 hover:opacity-100 transition-opacity min-w-[3rem] ${
            triggerClassName ?? ''
          }`}
          aria-label="Select Language"
        >
          <span className="truncate text-center">{activeLabel}</span>
          <ChevronDown className="w-3 h-3" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="center"
        className={`min-w-[7rem] p-0 bg-popover text-popover-foreground border border-border shadow-lg overflow-hidden ${
          contentClassName ?? ''
        }`}
      >
        {availableLocales.map((code) => (
          <DropdownMenuItem
            key={code}
            onSelect={() => onChange(code)}
            className="
            w-full
            cursor-pointer
            rounded-none
            px-3 py-2
            text-[13px]
            leading-[1.2]
            justify-center
            data-[highlighted]:bg-primary/80
            data-[highlighted]:text-primary-foreground
            focus:bg-primary/80
            focus:text-primary-foreground"
          >
            <span className="w-full text-center">{getLocaleLabel(code, code)}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
