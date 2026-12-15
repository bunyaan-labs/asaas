import { describe, expect, it, vi } from 'vitest'

vi.mock('@payload-config', () => ({ default: {} }))

import { commonBlockFields, createBlockLocales, defineBlock } from '../schema/defineBlock'
import { createAsaasServer } from '../server/asaasServer'

describe('defineBlock & commonBlockFields (SDK Schema)', () => {
  it('builds a valid Payload block with auto interfaceName, group, and alternateBgColor', () => {
    const locales = createBlockLocales({
      singular: { en: 'Clinic Booking', ar: 'حجز العيادة' },
      plural: { en: 'Clinic Bookings', ar: 'حجوزات العيادة' },
    })

    const block = defineBlock({
      slug: 'clinic-booking',
      labels: { singular: locales.singular, plural: locales.plural },
      group: 'Reservations',
      fields: [
        ...commonBlockFields.sectionHeader({ includeEyebrow: true }),
        commonBlockFields.mediaImage({ name: 'banner' }),
        commonBlockFields.ctaButton(),
      ],
    })

    expect(block.slug).toBe('clinic-booking')
    expect(block.interfaceName).toBe('ClinicBookingBlockProps')
    expect(block.admin?.group).toBe('Reservations')

    const fieldNames = block.fields.map((f) => ('name' in f ? f.name : undefined)).filter(Boolean)
    expect(fieldNames[0]).toBe('alternateBgColor')
    expect(fieldNames).toContain('eyebrow')
    expect(fieldNames).toContain('heading')
    expect(fieldNames).toContain('subtitle')
    expect(fieldNames).toContain('banner')
    expect(fieldNames).toContain('button')

    const bannerField = block.fields.find((f) => 'name' in f && f.name === 'banner') as any
    expect(bannerField.type).toBe('group')
    expect(bannerField.fields?.[0]?.relationTo).toBe('page-media')
  })

  it('respects includeAlternateBg: false and avoids duplicate alternateBgColor', () => {
    const withoutAlt = defineBlock({
      slug: 'plainCard',
      labels: { singular: 'Plain Card', plural: 'Plain Cards' },
      includeAlternateBg: false,
      fields: [{ name: 'title', type: 'text' }],
    })
    expect(withoutAlt.fields).toHaveLength(1)
    expect(withoutAlt.interfaceName).toBe('PlainCardBlockProps')
  })
})

describe('createAsaasServer()', () => {
  it('enforces overrideAccess: false on collections.find and applies domain filters', async () => {
    const mockFind = vi.fn(async () => ({
      docs: [{ id: '1', slug: 'service-a' }],
      totalDocs: 1,
      limit: 24,
      totalPages: 1,
      page: 1,
      hasPrevPage: false,
      hasNextPage: false,
    }))

    const mockPayload = {
      find: mockFind,
      findByID: vi.fn(async () => ({ id: '1' })),
      findGlobal: vi.fn(async () => ({ siteName: 'Demo' })),
      collections: {},
      config: { collections: [] },
    } as any

    const server = createAsaasServer({ payload: mockPayload })
    const services = await server.services.list({ locale: 'ar', limit: 6 })

    expect(services.docs).toHaveLength(1)
    expect(mockFind).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'services',
        overrideAccess: false,
        locale: 'ar',
        limit: 6,
        where: { active: { equals: true } },
      }),
    )

    const globalDoc = await server.globals.get('settings', { locale: 'en' })
    expect(globalDoc).toEqual({ siteName: 'Demo' })
  })
})
