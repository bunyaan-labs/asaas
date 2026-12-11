import { describe, expect, it, beforeEach } from 'vitest'
import { signMultisitesRequest, verifyMultisitesRequest } from '../hmac'
import {
  decryptMultisitesSecret,
  encryptMultisitesSecret,
  generatePairingToken,
  generateSigningSecret,
  isEncryptedSecret,
  maskMultisitesSecret,
} from '../secrets'
import { MemoryNonceStore } from '../nonceStore'
import { assertSafeOutboundUrl, isPrivateOrReservedIp } from '../ssrf'
import { mintSsoTicket, sanitizeSsoTargetPath, verifySsoTicket } from '../ssoTicket'

const TEST_MASTER_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'

describe('Multisites Security Primitives', () => {
  let nonceStore: MemoryNonceStore

  beforeEach(() => {
    nonceStore = new MemoryNonceStore()
  })

  describe('AES-256-GCM secrets', () => {
    it('encrypts and decrypts secrets round-trip with unique IVs', () => {
      const secret = generateSigningSecret()
      expect(secret.startsWith('ms_sec_')).toBe(true)

      const enc1 = encryptMultisitesSecret(secret, TEST_MASTER_KEY)
      const enc2 = encryptMultisitesSecret(secret, TEST_MASTER_KEY)
      expect(isEncryptedSecret(enc1)).toBe(true)
      expect(enc1).not.toBe(enc2)
      expect(decryptMultisitesSecret(enc1, TEST_MASTER_KEY)).toBe(secret)
      expect(decryptMultisitesSecret(enc2, TEST_MASTER_KEY)).toBe(secret)
    })

    it('rejects tampered ciphertext or wrong master key', () => {
      const enc = encryptMultisitesSecret('ms_sec_supersecretvalue', TEST_MASTER_KEY)
      const tampered = `${enc.slice(0, -4)}AAAA`
      expect(() => decryptMultisitesSecret(tampered, TEST_MASTER_KEY)).toThrow()
      expect(() => decryptMultisitesSecret(enc, 'different-key-material')).toThrow()
    })

    it('honors masterKeyOverride over process.env.FIELD_ENCRYPTION_KEY', () => {
      const origEnvKey = process.env.FIELD_ENCRYPTION_KEY
      try {
        process.env.FIELD_ENCRYPTION_KEY =
          'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
        const enc = encryptMultisitesSecret('ms_sec_override_test', TEST_MASTER_KEY)
        expect(decryptMultisitesSecret(enc, TEST_MASTER_KEY)).toBe('ms_sec_override_test')
        // Decrypting without the override (using FIELD_ENCRYPTION_KEY from env) must fail
        expect(() => decryptMultisitesSecret(enc)).toThrow()
      } finally {
        if (origEnvKey === undefined) delete process.env.FIELD_ENCRYPTION_KEY
        else process.env.FIELD_ENCRYPTION_KEY = origEnvKey
      }
    })

    it('masks secrets safely and generates pairing tokens', () => {
      const token = generatePairingToken()
      expect(token.startsWith('ms_pair_')).toBe(true)
      expect(maskMultisitesSecret('ms_sec_1234567890abcdef')).toBe('ms_sec…cdef')
      expect(maskMultisitesSecret('short')).toBe('••••••••')
    })
  })

  describe('HMAC-SHA256 request signing & replay protection', () => {
    const activeSecret = 'ms_sec_active_key_1234567890'
    const previousSecret = 'ms_sec_previous_key_0987654321'

    it('verifies a validly signed request and rejects replays of the same nonce', async () => {
      const now = 1_750_000_000
      const body = JSON.stringify({ hello: 'world' })
      const signed = signMultisitesRequest({
        siteId: 'store-a',
        secret: activeSecret,
        method: 'POST',
        pathname: '/api/multisites/actions/ping',
        rawBody: body,
        timestamp: now,
      })

      const res1 = await verifyMultisitesRequest({
        method: 'POST',
        pathname: '/api/multisites/actions/ping',
        headers: signed.headers,
        rawBody: body,
        expectedSiteId: 'store-a',
        secrets: [activeSecret],
        nonceStore,
        nowSeconds: now + 5,
      })
      expect(res1.valid).toBe(true)
      if (res1.valid) {
        expect(res1.matchedSecretIndex).toBe(0)
      }

      // Replay with same nonce must fail
      const res2 = await verifyMultisitesRequest({
        method: 'POST',
        pathname: '/api/multisites/actions/ping',
        headers: signed.headers,
        rawBody: body,
        expectedSiteId: 'store-a',
        secrets: [activeSecret],
        nonceStore,
        nowSeconds: now + 6,
      })
      expect(res2.valid).toBe(false)
      if (!res2.valid) {
        expect(res2.code).toBe('REPLAY_DETECTED')
      }
    })

    it('supports key rotation grace window via previous secret', async () => {
      const now = 1_750_000_000
      const signed = signMultisitesRequest({
        siteId: 'store-a',
        secret: previousSecret,
        method: 'GET',
        pathname: '/api/multisites/health',
        timestamp: now,
      })

      const res = await verifyMultisitesRequest({
        method: 'GET',
        pathname: '/api/multisites/health',
        headers: signed.headers,
        secrets: [activeSecret, previousSecret],
        nonceStore,
        nowSeconds: now,
      })
      expect(res.valid).toBe(true)
      if (res.valid) {
        expect(res.matchedSecretIndex).toBe(1)
      }
    })

    it('rejects body tampering and timestamp skew outside ±60s', async () => {
      const now = 1_750_000_000
      const signed = signMultisitesRequest({
        siteId: 'store-a',
        secret: activeSecret,
        method: 'POST',
        pathname: '/api/multisites/hub/events',
        rawBody: '{"amount":10}',
        timestamp: now,
      })

      const tampered = await verifyMultisitesRequest({
        method: 'POST',
        pathname: '/api/multisites/hub/events',
        headers: signed.headers,
        rawBody: '{"amount":9999}',
        secrets: [activeSecret],
        nonceStore,
        nowSeconds: now,
      })
      expect(tampered.valid).toBe(false)
      if (!tampered.valid) expect(tampered.code).toBe('INVALID_SIGNATURE')

      const skewed = await verifyMultisitesRequest({
        method: 'POST',
        pathname: '/api/multisites/hub/events',
        headers: signed.headers,
        rawBody: '{"amount":10}',
        secrets: [activeSecret],
        nonceStore,
        nowSeconds: now + 120,
      })
      expect(skewed.valid).toBe(false)
      if (!skewed.valid) expect(skewed.code).toBe('TIMESTAMP_SKEW')
    })
  })

  describe('SSRF outbound URL guard', () => {
    it('identifies private, loopback, link-local, metadata, ULA, and expanded/mapped IPv6 IPs', () => {
      expect(isPrivateOrReservedIp('127.0.0.1')).toBe(true)
      expect(isPrivateOrReservedIp('10.0.0.5')).toBe(true)
      expect(isPrivateOrReservedIp('172.16.4.2')).toBe(true)
      expect(isPrivateOrReservedIp('192.168.1.10')).toBe(true)
      expect(isPrivateOrReservedIp('169.254.169.254')).toBe(true)
      expect(isPrivateOrReservedIp('::')).toBe(true)
      expect(isPrivateOrReservedIp('::1')).toBe(true)
      expect(isPrivateOrReservedIp('0:0:0:0:0:0:0:1')).toBe(true)
      expect(isPrivateOrReservedIp('0000:0000:0000:0000:0000:0000:0000:0001')).toBe(true)
      expect(isPrivateOrReservedIp('::ffff:127.0.0.1')).toBe(true)
      expect(isPrivateOrReservedIp('::ffff:7f00:1')).toBe(true)
      expect(isPrivateOrReservedIp('::ffff:169.254.169.254')).toBe(true)
      expect(isPrivateOrReservedIp('::127.0.0.1')).toBe(true)
      expect(isPrivateOrReservedIp('64:ff9b::10.0.0.1')).toBe(true)
      expect(isPrivateOrReservedIp('2002:7f00:0001::1')).toBe(true)
      expect(isPrivateOrReservedIp('2001:0000::1')).toBe(true)
      expect(isPrivateOrReservedIp('2001:db8::1')).toBe(true)
      expect(isPrivateOrReservedIp('fc00::1')).toBe(true)
      expect(isPrivateOrReservedIp('fd12:3456::1')).toBe(true)
      expect(isPrivateOrReservedIp('fe80::1')).toBe(true)
      expect(isPrivateOrReservedIp('fec0::1')).toBe(true)
      expect(isPrivateOrReservedIp('ff02::1')).toBe(true)
      expect(isPrivateOrReservedIp('93.184.216.34')).toBe(false)
      expect(isPrivateOrReservedIp('2606:2800:220:1:248:1893:25c8:1946')).toBe(false)
    })

    it('blocks localhost (including trailing dot), metadata IP, and DNS resolving to private IP unless allowPrivateNetworks is set', async () => {
      await expect(
        assertSafeOutboundUrl('http://localhost:3000', { requireHttps: false }),
      ).rejects.toThrow(/Blocked private/)

      await expect(
        assertSafeOutboundUrl('http://localhost.:3000', { requireHttps: false }),
      ).rejects.toThrow(/Blocked private/)

      await expect(
        assertSafeOutboundUrl('http://[::ffff:7f00:1]:3000', { requireHttps: false }),
      ).rejects.toThrow(/Blocked private/)

      await expect(
        assertSafeOutboundUrl('http://169.254.169.254/latest/meta-data/', { requireHttps: false }),
      ).rejects.toThrow(/Blocked private/)

      await expect(
        assertSafeOutboundUrl('https://evil.example.com', {
          requireHttps: true,
          resolveHost: async () => [{ address: '10.2.3.4' }],
        }),
      ).rejects.toThrow(/resolved to blocked private/)

      const publicUrl = await assertSafeOutboundUrl('https://store.example.com', {
        requireHttps: true,
        resolveHost: async () => [{ address: '93.184.216.34' }],
      })
      expect(publicUrl.hostname).toBe('store.example.com')

      const localAllowed = await assertSafeOutboundUrl('http://localhost:3000', {
        allowPrivateNetworks: true,
      })
      expect(localAllowed.hostname).toBe('localhost')
    })
  })

  describe('Single-use 30s POST SSO tickets', () => {
    const secret = 'ms_sec_sso_secret_123456'

    it('mints, verifies, enforces single-use redemption, and sanitizes open redirects', async () => {
      const now = 1_750_000_000
      const minted = mintSsoTicket({
        hubUrl: 'https://hub.example.com',
        targetSiteId: 'site-1',
        email: 'Admin@Agency.com',
        targetPath: '/admin/collections/orders/123',
        secret,
        ttlSeconds: 30,
        nowSeconds: now,
      })

      const verified = await verifySsoTicket({
        ticket: minted.ticket,
        expectedSiteId: 'site-1',
        secrets: [secret],
        nonceStore,
        nowSeconds: now + 10,
      })
      expect(verified.valid).toBe(true)
      if (verified.valid) {
        expect(verified.payload.email).toBe('admin@agency.com')
        expect(verified.payload.targetPath).toBe('/admin/collections/orders/123')
      }

      // Second use must fail
      const replay = await verifySsoTicket({
        ticket: minted.ticket,
        expectedSiteId: 'site-1',
        secrets: [secret],
        nonceStore,
        nowSeconds: now + 12,
      })
      expect(replay.valid).toBe(false)
      if (!replay.valid) expect(replay.code).toBe('REPLAY_DETECTED')
    })

    it('rejects expired tickets, wrong site audience, and unsafe targetPath values', async () => {
      const now = 1_750_000_000
      const minted = mintSsoTicket({
        hubUrl: 'https://hub.example.com',
        targetSiteId: 'site-1',
        email: 'admin@agency.com',
        targetPath: '//evil.com/phish',
        secret,
        ttlSeconds: 30,
        nowSeconds: now,
      })

      expect(minted.payload.targetPath).toBe('/admin')
      expect(sanitizeSsoTargetPath('https://evil.com')).toBe('/admin')
      expect(sanitizeSsoTargetPath('/\\evil.com')).toBe('/admin')

      const wrongAud = await verifySsoTicket({
        ticket: minted.ticket,
        expectedSiteId: 'site-2',
        secrets: [secret],
        nonceStore,
        nowSeconds: now + 5,
      })
      expect(wrongAud.valid).toBe(false)
      if (!wrongAud.valid) expect(wrongAud.code).toBe('AUDIENCE_MISMATCH')

      const expired = await verifySsoTicket({
        ticket: minted.ticket,
        expectedSiteId: 'site-1',
        secrets: [secret],
        nonceStore,
        nowSeconds: now + 35,
      })
      expect(expired.valid).toBe(false)
      if (!expired.valid) expect(expired.code).toBe('EXPIRED')
    })
  })
})
