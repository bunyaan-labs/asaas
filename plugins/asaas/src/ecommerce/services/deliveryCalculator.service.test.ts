import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('only-server', () => ({}))

const mockPayloadFind = vi.fn()
vi.mock('../../core/utils/getResolvedPayload', () => ({
  getResolvedPayload: vi.fn(() =>
    Promise.resolve({
      find: mockPayloadFind,
      logger: {
        warn: vi.fn(),
        info: vi.fn(),
      },
    }),
  ),
}))

import {
  calculateDeliveryOptions,
  normalizeCountryCode,
} from './deliveryCalculator.service'

describe('deliveryCalculator.service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('normalizeCountryCode', () => {
    it('normalizes 2-letter country codes to uppercase', () => {
      expect(normalizeCountryCode('us')).toBe('US')
      expect(normalizeCountryCode('ae')).toBe('AE')
      expect(normalizeCountryCode('GB')).toBe('GB')
    })

    it('returns empty string for null, undefined, or empty strings', () => {
      expect(normalizeCountryCode(null)).toBe('')
      expect(normalizeCountryCode(undefined)).toBe('')
      expect(normalizeCountryCode('')).toBe('')
      expect(normalizeCountryCode('   ')).toBe('')
    })
  })

  describe('calculateDeliveryOptions', () => {
    const mockZones = [
      {
        id: 'zone-uae',
        name: 'UAE Local Delivery',
        zoneType: 'local',
        enabled: true,
        countries: ['AE'],
        methods: [
          {
            enabled: true,
            code: 'standard-ae',
            title: 'Courier Delivery (UAE)',
            pricingType: 'flat',
            rates: { rateAED: 2000 },
          },
          {
            enabled: true,
            code: 'express-ae',
            title: 'Same Day Express (UAE)',
            pricingType: 'free_over_amount',
            rates: { rateAED: 3500 },
            freeThresholds: { freeAboveAED: 10000 },
          },
        ],
      },
      {
        id: 'zone-gulf',
        name: 'Gulf Countries',
        zoneType: 'regional',
        enabled: true,
        countries: ['SA', 'KW', 'QA', 'BH', 'OM'],
        methods: [
          {
            enabled: true,
            code: 'gulf-express',
            title: 'Gulf Regional Courier',
            pricingType: 'flat',
            rates: { rateAED: 5000 },
          },
        ],
      },
    ]

    const physicalProducts = [
      { id: 'prod-1', shippable: true, shippingRule: 'physical' },
    ]

    it('returns delivery methods when customer country matches a configured shipping zone', async () => {
      mockPayloadFind.mockImplementation(async ({ collection }: { collection: string }) => {
        if (collection === 'products') return { docs: physicalProducts }
        if (collection === 'shipping-zones') return { docs: mockZones }
        return { docs: [] }
      })

      const result = await calculateDeliveryOptions({
        countryCode: 'AE',
        currency: 'AED',
        subtotal: 5000,
        cartItemProductIds: ['prod-1'],
      })

      expect(result.isDigitalOnly).toBe(false)
      expect(result.noShippingAvailable).toBe(false)
      expect(result.zoneId).toBe('zone-uae')
      expect(result.options).toHaveLength(2)
      expect(result.options[0].methodCode).toBe('standard-ae')
      expect(result.options[0].cost).toBe(2000)
      expect(result.options[1].methodCode).toBe('express-ae')
      expect(result.options[1].isFree).toBe(false)
    })

    it('returns free shipping when subtotal reaches free threshold', async () => {
      mockPayloadFind.mockImplementation(async ({ collection }: { collection: string }) => {
        if (collection === 'products') return { docs: physicalProducts }
        if (collection === 'shipping-zones') return { docs: mockZones }
        return { docs: [] }
      })

      const result = await calculateDeliveryOptions({
        countryCode: 'AE',
        currency: 'AED',
        subtotal: 15000, // exceeds 10000 threshold
        cartItemProductIds: ['prod-1'],
      })

      expect(result.options[1].isFree).toBe(true)
      expect(result.options[1].cost).toBe(0)
      expect(result.options[1].formattedCost).toBe('FREE')
    })

    it('returns noShippingAvailable=true when country has NO shipping zone configured', async () => {
      mockPayloadFind.mockImplementation(async ({ collection }: { collection: string }) => {
        if (collection === 'products') return { docs: physicalProducts }
        if (collection === 'shipping-zones') return { docs: mockZones }
        return { docs: [] }
      })

      const result = await calculateDeliveryOptions({
        countryCode: 'FR', // France is not in UAE or Gulf zones
        currency: 'AED',
        subtotal: 5000,
        cartItemProductIds: ['prod-1'],
      })

      expect(result.isDigitalOnly).toBe(false)
      expect(result.noShippingAvailable).toBe(true)
      expect(result.options).toEqual([])
      expect(result.defaultOption).toBeUndefined()
      expect(result.message).toBe('No shipping method available to your country.')
    })

    it('returns noShippingAvailable=true when matched zone has no enabled methods', async () => {
      const zoneWithoutMethods = [
        {
          id: 'zone-empty',
          name: 'Empty Zone',
          zoneType: 'local',
          enabled: true,
          countries: ['US'],
          methods: [
            {
              enabled: false,
              code: 'disabled-method',
              title: 'Disabled',
            },
          ],
        },
      ]

      mockPayloadFind.mockImplementation(async ({ collection }: { collection: string }) => {
        if (collection === 'products') return { docs: physicalProducts }
        if (collection === 'shipping-zones') return { docs: zoneWithoutMethods }
        return { docs: [] }
      })

      const result = await calculateDeliveryOptions({
        countryCode: 'US',
        currency: 'USD',
        subtotal: 5000,
        cartItemProductIds: ['prod-1'],
      })

      expect(result.noShippingAvailable).toBe(true)
      expect(result.options).toHaveLength(0)
    })

    it('matches rest_of_world zone when available for unlisted countries', async () => {
      const zonesWithROW = [
        ...mockZones,
        {
          id: 'zone-row',
          name: 'Rest of the World',
          zoneType: 'rest_of_world',
          enabled: true,
          countries: [],
          methods: [
            {
              enabled: true,
              code: 'intl-courier',
              title: 'International Shipping',
              pricingType: 'flat',
              rates: { rateAED: 8000 },
            },
          ],
        },
      ]

      mockPayloadFind.mockImplementation(async ({ collection }: { collection: string }) => {
        if (collection === 'products') return { docs: physicalProducts }
        if (collection === 'shipping-zones') return { docs: zonesWithROW }
        return { docs: [] }
      })

      const result = await calculateDeliveryOptions({
        countryCode: 'CA', // Canada
        currency: 'AED',
        subtotal: 5000,
        cartItemProductIds: ['prod-1'],
      })

      expect(result.noShippingAvailable).toBe(false)
      expect(result.zoneId).toBe('zone-row')
      expect(result.options).toHaveLength(1)
      expect(result.options[0].methodCode).toBe('intl-courier')
    })

    it('marks digital-only carts correctly without forcing shipping unavailable', async () => {
      mockPayloadFind.mockImplementation(async ({ collection }: { collection: string }) => {
        if (collection === 'products') {
          return {
            docs: [
              { id: 'item-1', digitalAsset: { url: '/files/book.pdf' }, shippingRule: 'digital' },
            ],
          }
        }
        return { docs: [] }
      })

      const result = await calculateDeliveryOptions({
        countryCode: 'FR',
        currency: 'USD',
        subtotal: 1500,
        cartItemProductIds: ['item-1'],
      })

      expect(result.isDigitalOnly).toBe(true)
      expect(result.options.length).toBeGreaterThan(0)
      expect(result.options[0].methodCode).toBe('digital')
      expect(result.noShippingAvailable).toBeUndefined()
    })

    it('falls back to default standard options when no shipping zones are configured in DB at all', async () => {
      mockPayloadFind.mockImplementation(async ({ collection }: { collection: string }) => {
        if (collection === 'products') return { docs: physicalProducts }
        if (collection === 'shipping-zones') return { docs: [] }
        return { docs: [] }
      })

      const result = await calculateDeliveryOptions({
        countryCode: 'US',
        currency: 'USD',
        subtotal: 2000,
        cartItemProductIds: ['prod-1'],
      })

      expect(result.isDigitalOnly).toBe(false)
      expect(result.noShippingAvailable).toBeUndefined()
      expect(result.options.length).toBeGreaterThan(0)
      expect(result.options[0].zoneId).toBe('default')
    })
  })
})
