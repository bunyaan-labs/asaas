import { describe, expect, it, vi, beforeEach } from 'vitest'
import { getRequestCurrency } from './getRequestCurrency'

const mockCookies = vi.fn()

vi.mock('next/headers', () => ({
  cookies: () => mockCookies(),
}))

describe('getRequestCurrency()', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('reads currency from "currency" cookie in uppercase', async () => {
    mockCookies.mockResolvedValueOnce({
      get: (key: string) => (key === 'currency' ? { value: 'gbp' } : undefined),
    })

    const result = await getRequestCurrency()
    expect(result).toBe('GBP')
  })

  it('falls back to "asaas_currency" when "currency" cookie is absent', async () => {
    mockCookies.mockResolvedValueOnce({
      get: (key: string) => (key === 'asaas_currency' ? { value: 'eur' } : undefined),
    })

    const result = await getRequestCurrency()
    expect(result).toBe('EUR')
  })

  it('falls back to "NEXT_CURRENCY" when others are absent', async () => {
    mockCookies.mockResolvedValueOnce({
      get: (key: string) => (key === 'NEXT_CURRENCY' ? { value: 'sar' } : undefined),
    })

    const result = await getRequestCurrency()
    expect(result).toBe('SAR')
  })

  it('returns undefined when no valid currency cookie is present', async () => {
    mockCookies.mockResolvedValueOnce({
      get: () => undefined,
    })

    const result = await getRequestCurrency()
    expect(result).toBeUndefined()
  })

  it('ignores invalid or unknown currency codes', async () => {
    mockCookies.mockResolvedValueOnce({
      get: (key: string) => (key === 'currency' ? { value: 'INVALID_CODE' } : undefined),
    })

    const result = await getRequestCurrency()
    expect(result).toBeUndefined()
  })
})

