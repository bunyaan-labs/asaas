import { describe, expect, it } from 'vitest'
import {
  formatAdminDate,
  mapLocaleToPayloadDateFNSKey,
  normalizeAdminDateDisplayPref,
  parseAdminDateDisplayCookie,
  resolveEffectiveDateFnsPattern,
  resolveEffectiveDateLocale,
  serializeAdminDateDisplayCookie,
} from '../adminDateDisplay'

describe('adminDateDisplay utilities', () => {
  it('serializes and parses cookie preferences safely', () => {
    const encoded = serializeAdminDateDisplayCookie({
      dateLocale: 'en-GB',
      dateFormat: 'dd/MM/yyyy, HH:mm',
    })
    expect(parseAdminDateDisplayCookie(encoded)).toEqual({
      dateLocale: 'en-GB',
      dateFormat: 'dd/MM/yyyy, HH:mm',
    })

    expect(parseAdminDateDisplayCookie('not-valid-json')).toBeNull()
    expect(parseAdminDateDisplayCookie('')).toBeNull()
    expect(parseAdminDateDisplayCookie(null)).toBeNull()
  })

  it('normalizes stored preferences over defaults', () => {
    expect(
      normalizeAdminDateDisplayPref(undefined, {
        defaultLocale: 'en-GB',
        defaultFormat: 'dd/MM/yyyy, HH:mm',
      }),
    ).toEqual({
      dateLocale: 'en-GB',
      dateFormat: 'dd/MM/yyyy, HH:mm',
    })

    expect(normalizeAdminDateDisplayPref({ dateLocale: 'ar-SA' })).toEqual({
      dateLocale: 'ar-SA',
      dateFormat: 'auto',
    })
  })

  it('maps BCP 47 locales strictly to supported @payloadcms/translations dateFNS keys', () => {
    expect(mapLocaleToPayloadDateFNSKey('en-GB')).toBe('en-US')
    expect(mapLocaleToPayloadDateFNSKey('ar-SA')).toBe('ar')
    expect(mapLocaleToPayloadDateFNSKey('ar-EG')).toBe('ar')
    expect(mapLocaleToPayloadDateFNSKey('zh-TW')).toBe('zh-TW')
    expect(mapLocaleToPayloadDateFNSKey('zh-CN')).toBe('zh-CN')
    expect(mapLocaleToPayloadDateFNSKey('unknown-XX', 'en-US')).toBe('en-US')
  })

  it('resolves effective locale and date-fns patterns for auto and explicit values', () => {
    expect(resolveEffectiveDateLocale('auto', 'ar')).toBe('ar-SA')
    expect(resolveEffectiveDateLocale('en-GB', 'en')).toBe('en-GB')

    expect(resolveEffectiveDateFnsPattern('auto', 'en-GB')).toBe('dd/MM/yyyy, HH:mm')
    expect(resolveEffectiveDateFnsPattern('auto', 'en-US')).toBe('MMM d, yyyy, h:mm a')
    expect(resolveEffectiveDateFnsPattern('auto', 'ar-SA')).toBe('dd/MM/yyyy, h:mm a')
    expect(resolveEffectiveDateFnsPattern('auto', 'ja-JP')).toBe('yyyy-MM-dd HH:mm')
    expect(resolveEffectiveDateFnsPattern('yyyy-MM-dd HH:mm', 'en-GB')).toBe('yyyy-MM-dd HH:mm')
  })

  it('formats datetime, date, and time consistently in UTC across locales and patterns', () => {
    const sample = new Date('2026-12-07T21:47:00.000Z')

    expect(
      formatAdminDate(
        sample,
        { dateLocale: 'en-GB', dateFormat: 'dd/MM/yyyy, HH:mm' },
        { timeZone: 'UTC' },
      ),
    ).toBe('07/12/2026, 21:47')

    expect(
      formatAdminDate(
        sample,
        { dateLocale: 'en-GB', dateFormat: 'dd/MM/yyyy, HH:mm' },
        { mode: 'date', timeZone: 'UTC' },
      ),
    ).toBe('07/12/2026')

    expect(
      formatAdminDate(
        sample,
        { dateLocale: 'en-GB', dateFormat: 'dd/MM/yyyy, HH:mm' },
        { mode: 'time', timeZone: 'UTC' },
      ),
    ).toBe('21:47')

    expect(
      formatAdminDate(
        sample,
        { dateLocale: 'en-US', dateFormat: 'MM/dd/yyyy, h:mm a' },
        { timeZone: 'UTC' },
      ),
    ).toBe('12/07/2026, 9:47 PM')

    expect(
      formatAdminDate(
        sample,
        { dateLocale: 'en-US', dateFormat: 'yyyy-MM-dd HH:mm' },
        { timeZone: 'UTC' },
      ),
    ).toBe('2026-12-07 21:47')

    expect(
      formatAdminDate(
        sample,
        { dateLocale: 'en-US', dateFormat: 'MMMM do yyyy, h:mm a' },
        { timeZone: 'UTC' },
      ),
    ).toBe('December 7th 2026, 9:47 PM')

    const arFormatted = formatAdminDate(
      sample,
      { dateLocale: 'ar-SA', dateFormat: 'd MMM yyyy, h:mm a' },
      { timeZone: 'UTC' },
    )
    expect(arFormatted.length).toBeGreaterThan(5)
    expect(arFormatted).toMatch(/2026|٢٠٢٦/)
    expect(arFormatted).toContain('ديسمبر')
  })
})
