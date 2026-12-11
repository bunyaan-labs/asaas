import 'only-server'
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto'
import type { Payload, PayloadRequest } from 'payload'
import { AIConfigError } from '../errors'

// ---------------------------------------------------------------------------
// Key derivation (lazy singleton)
// ---------------------------------------------------------------------------

let _key: Buffer | null = null

/**
 * Derives a 32-byte AES key from AI_ENCRYPTION_KEY or PAYLOAD_SECRET using
 * HKDF-SHA256 with a fixed salt string 'ai-settings-secrets'.
 * The key is cached after first derivation.
 */
function getKey(): Buffer {
  if (_key) return _key
  const secret = process.env['AI_ENCRYPTION_KEY'] ?? process.env['PAYLOAD_SECRET']
  if (!secret) {
    throw new AIConfigError(
      '[payload-ai] Missing AI_ENCRYPTION_KEY or PAYLOAD_SECRET environment variable — ' +
        'cannot encrypt/decrypt provider secrets.',
    )
  }
  const derived = hkdfSync(
    'sha256',
    Buffer.from(secret, 'utf8'),
    Buffer.alloc(0), // empty salt — the 'info' string provides domain separation
    Buffer.from('ai-settings-secrets', 'utf8'),
    32,
  )
  _key = Buffer.from(derived)
  return _key
}

// ---------------------------------------------------------------------------
// Encrypt / decrypt / mask
// ---------------------------------------------------------------------------

/**
 * Encrypts a plain-text secret with AES-256-GCM.
 * Returns a versioned envelope: `v1:<iv_b64>:<tag_b64>:<ciphertext_b64>`
 */
export function encryptSecret(plain: string): string {
  const key = getKey()
  const iv = randomBytes(12) // 96-bit IV for GCM
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return `v1:${iv.toString('base64')}:${tag.toString('base64')}:${enc.toString('base64')}`
}

/**
 * Decrypts a secret that was produced by encryptSecret().
 * Throws AIConfigError on malformed or tampered blobs.
 */
export function decryptSecret(blob: string): string {
  const parts = blob.split(':')
  if (parts.length !== 4 || parts[0] !== 'v1') {
    throw new AIConfigError(
      `[payload-ai] Invalid encrypted secret format — expected 'v1:<iv>:<tag>:<enc>'.`,
    )
  }
  const [, ivB64, tagB64, encB64] = parts
  const key = getKey()
  const iv = Buffer.from(ivB64!, 'base64')
  const tag = Buffer.from(tagB64!, 'base64')
  const enc = Buffer.from(encB64!, 'base64')
  const decipher = createDecipheriv('aes-256-gcm', key, iv)
  decipher.setAuthTag(tag)
  const plain = Buffer.concat([decipher.update(enc), decipher.final()])
  return plain.toString('utf8')
}

/**
 * Returns a masked display string safe for admin UI rendering.
 * - 8 chars or fewer → '••••'
 * - Longer → first 3 chars + '…' + last 4 chars
 */
export function maskSecret(plain: string): string {
  if (plain.length <= 8) return '••••'
  return plain.slice(0, 3) + '…' + plain.slice(-4)
}

// ---------------------------------------------------------------------------
// getAISettingsDecrypted — reads ai-settings and decrypts all provider apiKeys
// ---------------------------------------------------------------------------

/**
 * Fetches the ai-settings global with overrideAccess, bypassing the afterRead
 * masking hook, and decrypts every provider apiKey that starts with 'v1:'.
 */
export async function getAISettingsDecrypted(payload: Payload): Promise<Record<string, unknown>> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- 'ai-settings' is not in the consumer app's GlobalSlug union
  const doc = (await (payload.findGlobal as any)({
    slug: 'ai-settings',
    overrideAccess: true,
    // Signal to afterReadSecretsHook to skip masking.
    context: { aiDecrypt: true },
  })) as Record<string, unknown>

  const providers = doc['providers']
  if (Array.isArray(providers)) {
    doc['providers'] = (providers as Array<Record<string, unknown>>).map((p) => {
      const apiKey = p['apiKey']
      if (typeof apiKey === 'string' && apiKey.startsWith('v1:')) {
        try {
          return { ...p, apiKey: decryptSecret(apiKey) }
        } catch {
          // If decryption fails (e.g. wrong key), leave the value as-is so
          // the caller can decide how to handle it.
          return p
        }
      }
      return p
    })
  }

  return doc
}

// ---------------------------------------------------------------------------
// Payload global hooks — wired into AISettings.ts
// ---------------------------------------------------------------------------

/**
 * Returns true if the value looks like a masked secret.
 * Masked values contain the bullet character '•' or the ellipsis character '…'.
 */
export function isMaskedValue(value?: string | null): boolean {
  if (typeof value !== 'string') return false
  return value.includes('•') || value.includes('…')
}

/**
 * beforeChange hook: encrypts provider apiKey values before they are persisted.
 * If the apiKey in data is a masked display string (e.g. contains '•' or '…'),
 * restores the existing encrypted secret from originalDoc to avoid overwriting it.
 */
export const beforeChangeSecretsHook = (args: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Payload hook uses any
  data: any
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Payload hook uses any
  originalDoc?: any
  req: PayloadRequest
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Payload hook uses any
}): any => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- dynamic settings shape
  const data = args.data as Record<string, any>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- dynamic settings shape
  const originalDoc = args.originalDoc as Record<string, any> | undefined
  const providers = data['providers']
  if (!Array.isArray(providers)) return data

  const originalProviders = Array.isArray(originalDoc?.['providers'])
    ? (originalDoc?.['providers'] as Array<Record<string, any>>)
    : []

  data['providers'] = (providers as Array<Record<string, unknown>>).map((p, index) => {
    const apiKey = p['apiKey']

    // Attempt to match the existing provider row in originalDoc
    const orig =
      originalProviders.find(
        (o) =>
          (p['id'] && o['id'] === p['id']) ||
          (p['_id'] && o['_id'] === p['_id']) ||
          (p['providerKey'] && o['providerKey'] === p['providerKey']),
      ) ?? originalProviders[index]

    // 1. Masked display value was submitted:
    // User did not modify the secret; restore the existing encrypted key from database.
    if (typeof apiKey === 'string' && isMaskedValue(apiKey)) {
      if (orig && typeof orig['apiKey'] === 'string' && orig['apiKey'] !== '') {
        return { ...p, apiKey: orig['apiKey'] }
      }
      // If there was no valid existing key, do not persist masked characters.
      return { ...p, apiKey: '' }
    }

    // 2. Already encrypted envelope (e.g. programmatic update)
    if (typeof apiKey === 'string' && apiKey.startsWith('v1:')) {
      return p
    }

    // 3. New real plain-text secret entered by admin: encrypt with AES-256-GCM
    if (typeof apiKey === 'string' && apiKey.trim() !== '') {
      try {
        return { ...p, apiKey: encryptSecret(apiKey.trim()) }
      } catch {
        return p
      }
    }

    return p
  })

  return data
}

/**
 * afterRead hook: masks provider apiKey values for admin UI display.
 * Skips masking when req.context.aiDecrypt === true (internal service reads).
 */
export const afterReadSecretsHook = (args: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Payload hook uses any
  doc: any
  req: PayloadRequest
  context: Record<string, unknown>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Payload hook uses any
}): any => {
  // When getAISettingsDecrypted calls findGlobal it passes context.aiDecrypt = true.
  if (args.context?.['aiDecrypt'] === true) return args.doc

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- dynamic settings shape
  const doc = args.doc as Record<string, any>
  const providers = doc['providers']
  if (!Array.isArray(providers)) return doc

  doc['providers'] = (providers as Array<Record<string, unknown>>).map((p) => {
    const apiKey = p['apiKey']
    if (typeof apiKey === 'string' && apiKey !== '') {
      let plain = apiKey
      if (apiKey.startsWith('v1:')) {
        try {
          plain = decryptSecret(apiKey)
        } catch {
          plain = ''
        }
      }
      const display = plain ? maskSecret(plain) : '••••'
      return { ...p, apiKey: display }
    }
    return p
  })

  return doc
}
