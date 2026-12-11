'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { SelectField, useConfig, useField } from '@payloadcms/ui'
import type { OptionObject, SelectFieldClientComponent } from 'payload'
import { resolveStoreEnabledCurrencies } from '../static/currencies'

const SETTINGS_CACHE_TTL_MS = 5_000

let cachedEnabledCodes: string[] | null = null
let cachedAt = 0
let inFlightFetch: Promise<string[]> | null = null

async function fetchStoreEnabledCurrencies(apiBase: string): Promise<string[]> {
  const now = Date.now()
  if (cachedEnabledCodes && now - cachedAt < SETTINGS_CACHE_TTL_MS) {
    return cachedEnabledCodes
  }
  if (inFlightFetch) {
    return inFlightFetch
  }

  const normalizedBase = apiBase.endsWith('/') ? apiBase.slice(0, -1) : apiBase
  inFlightFetch = fetch(`${normalizedBase}/globals/settings?depth=0`, {
    credentials: 'include',
    headers: { Accept: 'application/json' },
  })
    .then(async (res) => {
      if (!res.ok) return resolveStoreEnabledCurrencies(null)
      const json = await res.json()
      const codes = resolveStoreEnabledCurrencies(json)
      cachedEnabledCodes = codes
      cachedAt = Date.now()
      return codes
    })
    .catch(() => resolveStoreEnabledCurrencies(null))
    .finally(() => {
      inFlightFetch = null
    })

  return inFlightFetch
}

/**
 * Resets the client-side store currency cache (useful in tests or after settings save).
 */
export function resetStoreCurrencyFieldCache(): void {
  cachedEnabledCodes = null
  cachedAt = 0
  inFlightFetch = null
}

/**
 * Payload Admin Client Select component for `currencyField({ scope: 'store' })`.
 *
 * Dynamically filters `CURRENCY_OPTIONS` to the currencies enabled in `WebsiteSettings`
 * (`defaultCurrency` + `supportedCurrencies` / `currencies`) without requiring a server restart,
 * while preserving any pre-existing currency value already saved on an older document.
 */
export const StoreCurrencySelectField: SelectFieldClientComponent = (props) => {
  const { field, path } = props
  const { config } = useConfig()
  const { value, setValue } = useField<string | string[]>({ path })
  const apiBase = config?.routes?.api || '/api'

  const [enabledCodes, setEnabledCodes] = useState<string[] | null>(() => {
    if (cachedEnabledCodes && Date.now() - cachedAt < SETTINGS_CACHE_TTL_MS) {
      return cachedEnabledCodes
    }
    return null
  })
  const autoDefaultedRef = useRef(false)

  useEffect(() => {
    let active = true
    fetchStoreEnabledCurrencies(apiBase).then((codes) => {
      if (active) {
        setEnabledCodes(codes)
      }
    })
    return () => {
      active = false
    }
  }, [apiBase])

  // Auto-populate store default currency on fresh forms when field value is unset
  useEffect(() => {
    if (!enabledCodes || enabledCodes.length === 0 || autoDefaultedRef.current) return
    if (field.hasMany) return
    const autoDefault = field.admin?.custom?.defaultToStorePrimary !== false
    if (!autoDefault) return

    const isEmpty = value === undefined || value === null || value === ''
    if (isEmpty) {
      autoDefaultedRef.current = true
      setValue(enabledCodes[0])
    }
  }, [enabledCodes, field.admin?.custom?.defaultToStorePrimary, field.hasMany, setValue, value])

  const scopedField = useMemo(() => {
    if (!enabledCodes || enabledCodes.length === 0) {
      return field
    }

    const currentValues = new Set<string>()
    if (Array.isArray(value)) {
      for (const item of value) {
        if (typeof item === 'string' && item.trim()) {
          currentValues.add(item.trim().toUpperCase())
        }
      }
    } else if (typeof value === 'string' && value.trim()) {
      currentValues.add(value.trim().toUpperCase())
    }

    const enabledSet = new Set(enabledCodes)
    const optionMap = new Map<string, OptionObject | string>()
    for (const opt of field.options || []) {
      const optValue = typeof opt === 'string' ? opt : opt.value
      optionMap.set(optValue.toUpperCase(), opt)
    }

    const orderedOptions: Array<OptionObject | string> = []
    const added = new Set<string>()

    // 1. Store-enabled currencies in WebsiteSettings priority order
    for (const code of enabledCodes) {
      const opt = optionMap.get(code)
      if (opt && !added.has(code)) {
        orderedOptions.push(opt)
        added.add(code)
      }
    }

    // 2. Preserve any currently persisted currency on legacy documents so the select never blanks out
    for (const code of currentValues) {
      if (!enabledSet.has(code) && !added.has(code)) {
        const opt = optionMap.get(code)
        if (opt) {
          orderedOptions.push(opt)
          added.add(code)
        }
      }
    }

    return {
      ...field,
      options: orderedOptions.length > 0 ? orderedOptions : field.options,
    }
  }, [enabledCodes, field, value])

  return <SelectField {...props} field={scopedField} />
}

export default StoreCurrencySelectField

