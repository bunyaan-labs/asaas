'use client'

import React, { useState, useMemo } from 'react'
import {
  ChevronsUpDown,
  Check as CheckIcon,
  Search as SearchIcon,
  Globe as GlobeIcon,
} from 'lucide-react'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { getCountriesList, type CountryType } from '@/core'
import { Popover, PopoverContent, PopoverTrigger } from '@/ui'
import { Command, CommandList } from '@/ui'
import { cn } from '@/core'

import { CountryFlag, type CountryFlagProps } from '@/ui/components/CountryFlag'
export { CountryFlag, type CountryFlagProps }

export interface CountriesComponentProps {
  /** Selected country value (ISO-2 code like 'US'/'SA', slug like 'united_states', or dialing code) */
  value?: string | null
  defaultValue?: string
  /** Callback fired when a country is selected */
  onSelect: (country: CountryType) => void
  /** Placeholder when no country is selected */
  placeholder?: string
  /** Search input placeholder */
  searchPlaceholder?: string
  /** Disable the dropdown */
  disabled?: boolean
  /** Show the international calling code (e.g. +966) */
  showPhoneCode?: boolean
  /** Show the currency code (e.g. SAR / USD) */
  showCurrency?: boolean
  /** Show flag icon next to country */
  showFlag?: boolean
  /** Size variant */
  size?: 'small' | 'medium' | 'large'
  /** Custom wrapper styling */
  className?: string
  /** Popover align */
  align?: 'start' | 'center' | 'end'
}

/**
 * CountriesComponent
 *
 * An interactive, searchable combobox for selecting a country with flag icons,
 * localized labels (EN/AR), currency codes, and dialing codes.
 *
 * @example
 *   <CountriesComponent
 *     value={selectedCountry}
 *     onSelect={(country) => setCountry(country.flagCode?.toUpperCase() || country.value)}
 *     showPhoneCode
 *     showCurrency
 *   />
 */
export const CountriesComponent: React.FC<CountriesComponentProps> = ({
  value,
  defaultValue = 'US',
  onSelect,
  placeholder,
  searchPlaceholder,
  disabled = false,
  showPhoneCode = false,
  showCurrency = false,
  showFlag = true,
  size = 'medium',
  className,
  align = 'start',
}) => {
  const { locale, dir } = useLocale()
  const isRtl = dir === 'rtl'
  const [open, setOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const countries = useMemo(() => {
    return getCountriesList(locale as 'en' | 'ar')
  }, [locale])

  // Resolve active country from value or defaultValue
  const selectedCountry = useMemo(() => {
    const target = (value || defaultValue || '').trim().toLowerCase().replace(/\s+/g, '_')
    if (!target) return null

    return (
      countries.find(
        (c) =>
          c.flagCode?.toLowerCase() === target ||
          c.value.toLowerCase() === target ||
          c.value.toLowerCase().replace(/_/g, '-') === target ||
          c.label.toLowerCase() === target,
      ) || null
    )
  }, [countries, value, defaultValue])

  // Filter countries matching query in English, Arabic, ISO flag code, or dialing code
  const filteredCountries = useMemo(() => {
    if (!searchQuery.trim()) return countries
    const q = searchQuery.trim().toLowerCase()

    return countries.filter((c) => {
      const enMatch = c.value.toLowerCase().includes(q)
      const labelMatch = c.label.toLowerCase().includes(q)
      const flagMatch = c.flagCode?.toLowerCase().includes(q)
      const telMatch = c.telCode.toLowerCase().includes(q)
      const currMatch = c.currency?.toLowerCase().includes(q)

      return enMatch || labelMatch || flagMatch || telMatch || currMatch
    })
  }, [countries, searchQuery])

  const defaultPlaceholder = isRtl ? 'اختر الدولة...' : 'Select country...'
  const defaultSearchPlaceholder = isRtl ? 'ابحث عن دولة...' : 'Search country or code...'

  const sizeClasses = {
    small: 'h-8 px-2.5 text-xs',
    medium: 'h-10 px-3.5 text-xs font-medium',
    large: 'h-12 px-4 text-sm font-medium',
  }

  return (
    <div dir={dir} className={cn('relative w-full', className)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            role="combobox"
            aria-controls={`countries-list`}
            aria-expanded={open}
            disabled={disabled}
            className={cn(
              'flex w-full items-center justify-between gap-2 rounded-xl border border-border bg-background transition-all',
              'hover:border-primary/50 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20',
              'disabled:cursor-not-allowed disabled:opacity-50',
              sizeClasses[size],
              open && 'border-primary ring-2 ring-primary/20',
            )}
          >
            <div className="flex items-center gap-2.5 min-w-0 truncate">
              {selectedCountry ? (
                <>
                  {showFlag && selectedCountry.flagCode && (
                    <CountryFlag
                      flagCode={selectedCountry.flagCode}
                      alt={selectedCountry.label}
                      width={size === 'small' ? 18 : 22}
                    />
                  )}
                  <span className="truncate text-foreground font-medium">
                    {selectedCountry.label}
                  </span>
                  {showPhoneCode && (
                    <span className="shrink-0 text-muted-foreground text-[11px]">
                      ({selectedCountry.telCode})
                    </span>
                  )}
                  {showCurrency && selectedCountry.currency && (
                    <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground uppercase">
                      {selectedCountry.currency}
                    </span>
                  )}
                </>
              ) : (
                <span className="text-muted-foreground">{placeholder || defaultPlaceholder}</span>
              )}
            </div>

            <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground/60" />
          </button>
        </PopoverTrigger>

        <PopoverContent
          align={align}
          sideOffset={6}
          className="w-(--radix-popover-trigger-width) min-w-[280px] p-0 shadow-lg rounded-xl border-border bg-popover"
        >
          <Command shouldFilter={false} className="w-full">
            <div className="flex items-center border-b border-border px-3 py-2">
              <SearchIcon className="size-4 shrink-0 text-muted-foreground me-2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={searchPlaceholder || defaultSearchPlaceholder}
                className="w-full bg-transparent text-xs text-foreground placeholder:text-muted-foreground outline-none"
                autoFocus
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-[10px] text-muted-foreground hover:text-foreground px-1"
                >
                  {isRtl ? 'مسح' : 'Clear'}
                </button>
              )}
            </div>

            <CommandList className="max-h-64 overflow-y-auto p-1.5 divide-y divide-border/20">
              {filteredCountries.length === 0 ? (
                <div className="py-6 text-center text-xs text-muted-foreground">
                  {isRtl ? 'لم يتم العثور على دولة مطابقة.' : 'No matching country found.'}
                </div>
              ) : (
                filteredCountries.map((country) => {
                  const isSelected =
                    selectedCountry?.value === country.value ||
                    selectedCountry?.flagCode === country.flagCode

                  return (
                    <button
                      key={country.value}
                      type="button"
                      onClick={() => {
                        onSelect(country)
                        setOpen(false)
                        setSearchQuery('')
                      }}
                      className={cn(
                        'flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-start text-xs transition-colors',
                        'hover:bg-muted/70 focus:bg-muted focus:outline-none',
                        isSelected ? 'bg-primary/10 text-primary font-semibold' : 'text-foreground',
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1 truncate">
                        {showFlag && country.flagCode && (
                          <CountryFlag flagCode={country.flagCode} alt={country.label} width={20} />
                        )}
                        <span className="truncate">{country.label}</span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {showPhoneCode && (
                          <span className="text-[11px] text-muted-foreground">
                            {country.telCode}
                          </span>
                        )}
                        {showCurrency && country.currency && (
                          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground uppercase">
                            {country.currency}
                          </span>
                        )}
                        {isSelected && <CheckIcon className="size-3.5 text-primary shrink-0" />}
                      </div>
                    </button>
                  )
                })
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  )
}

export default CountriesComponent
