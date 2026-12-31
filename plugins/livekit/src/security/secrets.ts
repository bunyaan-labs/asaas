import 'only-server'
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  hkdfSync,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from 'node:crypto'

const ENVELOPE_PREFIX = 'v1'
const PASSWORD_PREFIX = 'scrypt'
const HKDF_INFO = Buffer.from('bunyaan-livekit-secrets', 'utf8')
const SCRYPT_KEY_LENGTH = 64

function deriveAesKey(masterKeyOverride?: string): Buffer {
  const rawSecret =
    masterKeyOverride ?? process.env.FIELD_ENCRYPTION_KEY ?? process.env.PAYLOAD_SECRET

  if (!rawSecret || rawSecret.trim().length === 0) {
    throw new Error(
      '[@bunyaan/payload-livekit] Missing FIELD_ENCRYPTION_KEY or PAYLOAD_SECRET — cannot encrypt or decrypt secrets.',
    )
  }

  const keyMaterial = /^[0-9a-fA-F]{64}$/.test(rawSecret)
    ? Buffer.from(rawSecret, 'hex')
    : Buffer.from(rawSecret, 'utf8')

  const derived = hkdfSync('sha256', keyMaterial, Buffer.alloc(0), HKDF_INFO, 32)
  return Buffer.from(derived)
}

export function isEncryptedSecret(value?: string | null): value is string {
  if (typeof value !== 'string') return false
  const parts = value.split(':')
  return parts.length === 4 && parts[0] === ENVELOPE_PREFIX
}

export function isMaskedSecret(value?: string | null): boolean {
  if (typeof value !== 'string') return false
  return value.includes('•') || value.includes('…')
}

export function isMaskedPasswordPlaceholder(value?: string | null): boolean {
  if (typeof value !== 'string') return false
  const trimmed = value.trim()
  return trimmed.length > 0 && /^[•·]+$/.test(trimmed)
}

export function stripPasswordMaskPlaceholder(value: string): string {
  return value.replace(/^[•·]+|[•·]+$/g, '')
}

export function encryptLiveKitSecret(plain: string, masterKeyOverride?: string): string {
  if (!plain) return ''
  if (isEncryptedSecret(plain)) return plain

  const key = deriveAesKey(masterKeyOverride)
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()

  return `${ENVELOPE_PREFIX}:${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`
}

export function decryptLiveKitSecret(blob: string, masterKeyOverride?: string): string {
  if (!isEncryptedSecret(blob)) {
    throw new Error(
      "[@bunyaan/payload-livekit] Invalid encrypted secret format — expected 'v1:<iv>:<tag>:<ciphertext>'.",
    )
  }

  const [, ivB64, tagB64, encB64] = blob.split(':')
  const key = deriveAesKey(masterKeyOverride)
  const iv = Buffer.from(ivB64!, 'base64')
  const tag = Buffer.from(tagB64!, 'base64')
  const enc = Buffer.from(encB64!, 'base64')

  const decipher = createDecipheriv('aes-256-gcm', key, iv)
  decipher.setAuthTag(tag)
  const plain = Buffer.concat([decipher.update(enc), decipher.final()])
  return plain.toString('utf8')
}

export function tryDecryptLiveKitSecret(
  value?: string | null,
  masterKeyOverride?: string,
): string {
  if (!value || typeof value !== 'string') return ''
  if (!isEncryptedSecret(value)) return value
  return decryptLiveKitSecret(value, masterKeyOverride)
}

export function maskLiveKitSecret(plain?: string | null): string {
  if (!plain) return ''
  if (plain.length <= 10) return '••••••••'
  return `${plain.slice(0, 4)}…${plain.slice(-4)}`
}

export function isHashedRoomPassword(value?: string | null): value is string {
  if (typeof value !== 'string') return false
  const parts = value.split(':')
  return parts.length === 3 && parts[0] === PASSWORD_PREFIX && parts[1]!.length > 0 && parts[2]!.length > 0
}

export function hashRoomPassword(plain: string): string {
  if (!plain) return ''
  if (isHashedRoomPassword(plain)) return plain
  const salt = randomBytes(16).toString('hex')
  const derived = scryptSync(plain, salt, SCRYPT_KEY_LENGTH).toString('hex')
  return `${PASSWORD_PREFIX}:${salt}:${derived}`
}

function verifySingleRoomPassword(candidate: string, stored: string): boolean {
  if (!candidate || !stored) return false
  if (isHashedRoomPassword(stored)) {
    const [, salt, hashHex] = stored.split(':')
    const expected = Buffer.from(hashHex!, 'hex')
    const actual = scryptSync(candidate, salt!, expected.length)
    return expected.length === actual.length && timingSafeEqual(expected, actual)
  }

  // Legacy plaintext compatibility — compare SHA-256 digests in constant time
  const expectedDigest = createHash('sha256').update(stored, 'utf8').digest()
  const actualDigest = createHash('sha256').update(candidate, 'utf8').digest()
  return timingSafeEqual(expectedDigest, actualDigest)
}

export function verifyRoomPassword(candidate: string, stored: string): boolean {
  if (!candidate || !stored) return false
  if (verifySingleRoomPassword(candidate, stored)) return true
  const trimmed = candidate.trim()
  if (trimmed.length > 0 && trimmed !== candidate) {
    return verifySingleRoomPassword(trimmed, stored)
  }
  return false
}
