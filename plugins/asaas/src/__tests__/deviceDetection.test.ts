import { describe, expect, it, vi } from 'vitest'
import {
  detectDeviceTypeFromUserAgent,
  resolveDeviceType,
} from '../analytics/deviceDetection'

const recordHeartbeatMock = vi.fn(async () => {})

vi.mock('../analytics/admin/live-visitors/drivers/driverManager', () => ({
  getLivePresenceDriver: async () => ({
    name: 'database',
    recordHeartbeat: recordHeartbeatMock,
    removeSession: vi.fn(),
    getLiveStats: vi.fn(),
    ping: async () => true,
  }),
}))

vi.mock('@/core', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>()
  return {
    ...actual,
    getGeoDetailsFromHeadersAsync: async () => ({
      countryCode: 'US',
      countryName: 'United States',
      city: 'NYC',
      region: 'NY',
    }),
    getCountryCodeFromHeadersAsync: async () => 'US',
  }
})

const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1'
const ANDROID_PHONE_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Mobile Safari/537.36'
const ANDROID_TABLET_UA =
  'Mozilla/5.0 (Linux; Android 13; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36'
const IPAD_UA =
  'Mozilla/5.0 (iPad; CPU OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1'
const IPADOS_DESKTOP_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15'
const WINDOWS_CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36'
const OPERA_MINI_UA =
  'Opera/9.80 (J2ME/MIDP; Opera Mini/9.80 (S60; SymbOS; Opera Mobi/23.348; U; en) Presto/2.5.25 Version/10.54'

describe('analytics device detection', () => {
  it('classifies mobile, tablet, and desktop user agents case-insensitively', () => {
    expect(detectDeviceTypeFromUserAgent(IPHONE_UA)).toBe('mobile')
    expect(detectDeviceTypeFromUserAgent(IPHONE_UA.toLowerCase())).toBe('mobile')
    expect(detectDeviceTypeFromUserAgent(ANDROID_PHONE_UA)).toBe('mobile')
    expect(detectDeviceTypeFromUserAgent(ANDROID_PHONE_UA.toLowerCase())).toBe('mobile')
    expect(detectDeviceTypeFromUserAgent(OPERA_MINI_UA)).toBe('mobile')

    expect(detectDeviceTypeFromUserAgent(ANDROID_TABLET_UA)).toBe('tablet')
    expect(detectDeviceTypeFromUserAgent(IPAD_UA)).toBe('tablet')
    expect(detectDeviceTypeFromUserAgent(IPADOS_DESKTOP_UA, 5)).toBe('tablet')

    expect(detectDeviceTypeFromUserAgent(IPADOS_DESKTOP_UA, 0)).toBe('desktop')
    expect(detectDeviceTypeFromUserAgent(WINDOWS_CHROME_UA)).toBe('desktop')
    expect(detectDeviceTypeFromUserAgent('')).toBe('desktop')
  })

  it('overrides stale/incorrect client desktop hints when HTTP user-agent is mobile or tablet', () => {
    expect(resolveDeviceType('desktop', IPHONE_UA)).toBe('mobile')
    expect(resolveDeviceType('desktop', ANDROID_PHONE_UA)).toBe('mobile')
    expect(resolveDeviceType('desktop', ANDROID_TABLET_UA)).toBe('tablet')
    expect(resolveDeviceType(undefined, IPHONE_UA)).toBe('mobile')

    // Preserves explicit client non-desktop detection (e.g. iPadOS desktop-mode UA)
    expect(resolveDeviceType('tablet', IPADOS_DESKTOP_UA)).toBe('tablet')
    expect(resolveDeviceType('mobile', WINDOWS_CHROME_UA)).toBe('mobile')
    expect(resolveDeviceType('other', WINDOWS_CHROME_UA)).toBe('other')

    expect(resolveDeviceType('desktop', WINDOWS_CHROME_UA)).toBe('desktop')
    expect(resolveDeviceType('', WINDOWS_CHROME_UA)).toBe('desktop')
  })

  it('records mobile visits in liveHeartbeatEndpoint even if client sends desktop', async () => {
    recordHeartbeatMock.mockClear()
    const { liveHeartbeatEndpoint } = await import(
      '../analytics/admin/live-visitors/service'
    )

    const res = await liveHeartbeatEndpoint.handler!({
      payload: {
        findGlobal: vi.fn(async () => ({ enableLiveVisitors: true })),
        logger: { warn: vi.fn(), error: vi.fn() },
      },
      headers: new Headers({ 'user-agent': IPHONE_UA }),
      json: async () => ({
        sessionId: 'lp_test_mobile',
        currentPath: '/',
        deviceType: 'desktop',
        browser: 'Safari',
      }),
    } as any)

    expect(res.status).toBe(200)
    expect(recordHeartbeatMock).toHaveBeenCalledTimes(1)
    expect((recordHeartbeatMock.mock.calls[0] as any)[0].deviceType).toBe('mobile')
  }, 15000)

  it('records mobile visits in analyticsTrackEndpoint even if client sends desktop', async () => {
    const createMock = vi.fn(async () => ({ id: 'dev-1' }))
    const { analyticsTrackEndpoint } = await import('../analytics/trackEndpoint')

    const res = await analyticsTrackEndpoint.handler!({
      payload: {
        findGlobal: vi.fn(async ({ slug }: { slug: string }) => {
          if (slug === 'analytics') return { enabled: true, homePageViews: {} }
          if (slug === 'settings') return { enableAnalyticsDashboard: true }
          return {}
        }),
        updateGlobal: vi.fn(async () => ({})),
        find: vi.fn(async () => ({ docs: [] })),
        create: createMock,
        update: vi.fn(async () => ({})),
        logger: { warn: vi.fn(), error: vi.fn() },
      },
      headers: new Headers({ 'user-agent': ANDROID_PHONE_UA }),
      json: async () => ({
        type: 'page',
        path: '/',
        deviceType: 'desktop',
        browser: 'Chrome',
      }),
    } as any)

    expect(res.status).toBe(200)
    const deviceCreate = createMock.mock.calls.find(
      (call: any[]) => call[0]?.collection === 'device-analytics',
    )
    expect(deviceCreate).toBeTruthy()
    expect(deviceCreate![0].data.mobile).toBe(1)
    expect(deviceCreate![0].data.desktop).toBe(0)
    expect(deviceCreate![0].data.tablet).toBe(0)
  })
})
