'use client'

import React, { useMemo } from 'react'
import { ChevronDown } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/ui'
import { CURRENCY_MAP } from '@/core/static/currencies'
import { useOptionalAppSettings } from '@/essentials/providers/AppSettings.provider'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useOptionalCurrency } from '@/essentials/providers/Currency.provider'

export const CurrencyMenu: React.FC<{
  currencies?: string[]
  triggerClassName?: string
  contentClassName?: string
  onSelect?: () => void
}> = ({ currencies: explicitCurrencies, triggerClassName, contentClassName, onSelect }) => {
  const currencyCtx = useOptionalCurrency()
  const localeCtx = useLocale()
  const value = currencyCtx?.currency || localeCtx.currency
  const setCurrency = currencyCtx?.setCurrency || localeCtx.setCurrency
  const settings = useOptionalAppSettings()

  const items = useMemo(() => {
    let rawList: string[] = []
    if (Array.isArray(explicitCurrencies) && explicitCurrencies.length > 0) {
      rawList = explicitCurrencies
    } else if (
      Array.isArray(settings?.supportedCurrencies) &&
      settings.supportedCurrencies.length > 0
    ) {
      rawList = settings.supportedCurrencies
    } else if (Array.isArray(settings?.currencies) && settings.currencies.length > 0) {
      rawList = settings.currencies
    } else if (settings?.defaultCurrency) {
      rawList = [settings.defaultCurrency]
    } else if (value) {
      rawList = [value]
    }

    const seen = new Set<string>()
    const valid: string[] = []

    for (const raw of rawList) {
      if (typeof raw !== 'string') continue
      const upper = raw.trim().toUpperCase()
      if (upper && CURRENCY_MAP[upper] && !seen.has(upper)) {
        seen.add(upper)
        valid.push(upper)
      }
    }

    // Ensure active currency is always in the list
    if (value && CURRENCY_MAP[value.toUpperCase()] && !seen.has(value.toUpperCase())) {
      valid.push(value.toUpperCase())
    }

    return valid
  }, [explicitCurrencies, settings, value])

  if (items.length === 0) return null
  if (items.length === 1)
    return (
      <span
        suppressHydrationWarning
        className={`w-full flex items-center justify-center text-[14px] leading-[1.2] py-0.5 text-current opacity-80 min-w-[3rem] ${triggerClassName ?? ''}`}
      >
        {items[0] ?? value}
      </span>
    )

  const router = useRouter()

  const onChange = (next: string) => {
    setCurrency(next)
    onSelect?.()
    router.refresh()
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          suppressHydrationWarning
          className={`flex items-center justify-center gap-1 text-[14px] leading-[1.2] py-0.5 text-current opacity-80 hover:opacity-100 transition-opacity min-w-[3rem] ${triggerClassName ?? ''}`}
        >
          <span className="truncate text-center" suppressHydrationWarning>
            {value}
          </span>
          <ChevronDown className="w-3 h-3" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="center"
        className={`min-w-[6rem] p-0 bg-popover text-popover-foreground border border-border shadow-lg overflow-hidden ${contentClassName ?? ''}`}
      >
        {items.map((cur) => (
          <DropdownMenuItem
            key={cur}
            onSelect={() => onChange(cur)}
            className="
            w-full
            cursor-pointer
            rounded-none
            px-3 py-2
            text-[14px]
            leading-[1.2]
            justify-center
            data-[highlighted]:bg-primary/80
            data-[highlighted]:text-primary-foreground
            focus:bg-primary/80
            focus:text-primary-foreground"
          >
            <span className="w-full text-center">{cur}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
