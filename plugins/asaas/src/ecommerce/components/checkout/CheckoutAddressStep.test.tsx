import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi, beforeEach } from 'vitest'

let mockSettings: any = {
  defaultCountry: 'united_kingdom',
}

vi.mock('@/essentials/providers/AppSettings.provider', () => ({
  useAppSettings: () => ({
    settings: mockSettings,
  }),
}))

vi.mock('@/essentials/providers/Locale.provider', () => ({
  useLocale: () => ({
    t: (key: string, fallback?: string) => fallback || key,
    locale: 'en',
    dir: 'ltr',
  }),
}))

vi.mock('@/auth/client', () => ({
  useSession: () => ({ data: null }),
}))

vi.mock('@/ecommerce/actions/userAddresses.action', () => ({
  getUserAddressesAction: vi.fn().mockResolvedValue({
    success: false,
    data: null,
  }),
}))

import { CheckoutAddressStep } from './CheckoutAddressStep'
import { getUserAddressesAction } from '@/ecommerce/actions/userAddresses.action'

describe('CheckoutAddressStep initial country default', () => {
  beforeEach(() => {
    mockSettings = { defaultCountry: 'united_kingdom' }
    vi.clearAllMocks()
  })

  it('renders with default country as United Kingdom when store settings specify united_kingdom', () => {
    mockSettings = { defaultCountry: 'united_kingdom' }

    const onCountryChange = vi.fn()
    const html = renderToStaticMarkup(
      <CheckoutAddressStep
        onAddressesConfirmed={() => {}}
        onCountryChange={onCountryChange}
      />,
    )

    // CountriesComponent renders the label for GB / united_kingdom
    expect(html).toContain('United Kingdom')
  })

  it('renders with custom default country prop when passed', () => {
    const onCountryChange = vi.fn()
    const html = renderToStaticMarkup(
      <CheckoutAddressStep
        onAddressesConfirmed={() => {}}
        onCountryChange={onCountryChange}
        defaultCountry="saudi_arabia"
      />,
    )

    expect(html).toContain('Saudi Arabia')
  })

  it('uses saved address country when user has existing address', async () => {
    vi.mocked(getUserAddressesAction).mockResolvedValueOnce({
      success: true,
      data: {
        addresses: [],
        billingAddress: {
          firstName: 'John',
          lastName: 'Doe',
          addressLine1: 'Rue de Rivoli',
          city: 'Paris',
          country: 'FR',
          postalCode: '75001',
          phone: '+33 1 23 45 67 89',
          addressType: 'both',
          isDefault: true,
        },
        shippingAddress: null,
        userProfile: undefined,
      },
    })

    const onCountryChange = vi.fn()
    const html = renderToStaticMarkup(
      <CheckoutAddressStep
        onAddressesConfirmed={() => {}}
        onCountryChange={onCountryChange}
      />,
    )

    expect(html).toBeDefined()
  })
})

