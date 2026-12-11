import { describe, expect, it, vi } from 'vitest'
import { formatAIDate } from '../dateDisplay'
import { aiPlugin } from '../../plugin/aiPlugin'
import { resolveAIPluginOptions } from '../../plugin/options'

describe('AI plugin dateDisplay utilities & plugin option wiring', () => {
  it('formats datetime, date, and time consistently in UTC', () => {
    const sample = new Date('2026-12-07T21:47:00.000Z')

    expect(
      formatAIDate(sample, {
        dateLocale: 'en-GB',
        dateFormat: 'dd/MM/yyyy, HH:mm',
        timeZone: 'UTC',
      }),
    ).toBe('07/12/2026, 21:47')

    expect(
      formatAIDate(sample, {
        dateLocale: 'en-US',
        dateFormat: 'MM/dd/yyyy, h:mm a',
        mode: 'date',
        timeZone: 'UTC',
      }),
    ).toBe('12/07/2026')

    expect(
      formatAIDate(sample, {
        dateLocale: 'en-US',
        dateFormat: 'MM/dd/yyyy, h:mm a',
        mode: 'time',
        timeZone: 'UTC',
      }),
    ).toBe('9:47 PM')

    expect(
      formatAIDate(sample, {
        dateLocale: 'en-US',
        dateFormat: 'yyyy-MM-dd HH:mm',
        timeZone: 'UTC',
      }),
    ).toBe('2026-12-07 21:47')
  })

  it('resolves dateDisplay plugin options and keeps callbacks server-only while exposing serializable config on admin.custom', async () => {
    const resolver = vi.fn().mockResolvedValue({
      dateLocale: 'en-GB',
      dateFormat: 'dd/MM/yyyy, HH:mm',
    })

    const resolved = resolveAIPluginOptions({
      dateDisplay: {
        defaultLocale: 'en-GB',
        defaultFormat: 'dd/MM/yyyy, HH:mm',
        preferenceKey: 'custom-date-key',
        resolveUserDateDisplay: resolver,
      },
    })

    expect(resolved.dateDisplay.defaultLocale).toBe('en-GB')
    expect(resolved.dateDisplay.defaultFormat).toBe('dd/MM/yyyy, HH:mm')
    expect(resolved.dateDisplay.preferenceKey).toBe('custom-date-key')
    expect(resolved.dateDisplay.resolveUserDateDisplay).toBe(resolver)

    const updatedConfig = await aiPlugin({
      dateDisplay: {
        defaultLocale: 'en-GB',
        defaultFormat: 'dd/MM/yyyy, HH:mm',
        preferenceKey: 'custom-date-key',
        resolveUserDateDisplay: resolver,
      },
    })({ collections: [] } as never)

    const adminCustom = (updatedConfig.admin as { custom?: Record<string, unknown> })?.custom
    expect(adminCustom?.aiDateDisplay).toEqual({
      defaultLocale: 'en-GB',
      defaultFormat: 'dd/MM/yyyy, HH:mm',
      preferenceKey: 'custom-date-key',
    })
    expect('resolveUserDateDisplay' in (adminCustom?.aiDateDisplay as Record<string, unknown>)).toBe(
      false,
    )

    const serverOpts = (updatedConfig.custom as { aiPluginOptions?: typeof resolved })
      ?.aiPluginOptions
    expect(serverOpts?.dateDisplay.resolveUserDateDisplay).toBe(resolver)
  })
})
