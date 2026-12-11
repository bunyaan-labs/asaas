import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto'

const ENVELOPE_PREFIX = 'v1'
const HKDF_INFO = Buffer.from('bunyaan-multisites-secrets', 'utf8')

function deriveAesKey(masterKeyOverride?: string): Buffer {
  const rawSecret =
    masterKeyOverride ?? process.env.FIELD_ENCRYPTION_KEY ?? process.env.PAYLOAD_SECRET

  if (!rawSecret || rawSecret.trim().length === 0) {
    throw new Error(
      '[@bunyaan/payload-multisites] Missing FIELD_ENCRYPTION_KEY or PAYLOAD_SECRET — cannot encrypt or decrypt secrets.',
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

export function encryptMultisitesSecret(plain: string, masterKeyOverride?: string): string {
  if (!plain) return ''
  if (isEncryptedSecret(plain)) return plain

  const key = deriveAesKey(masterKeyOverride)
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()

  return `${ENVELOPE_PREFIX}:${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`
}

export function decryptMultisitesSecret(blob: string, masterKeyOverride?: string): string {
  if (!isEncryptedSecret(blob)) {
    throw new Error(
      "[@bunyaan/payload-multisites] Invalid encrypted secret format — expected 'v1:<iv>:<tag>:<ciphertext>'.",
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

export function maskMultisitesSecret(plain?: string | null): string {
  if (!plain) return ''
  if (plain.length <= 10) return '••••••••'
  return `${plain.slice(0, 6)}…${plain.slice(-4)}`
}

export function generateSigningSecret(): string {
  return `ms_sec_${randomBytes(32).toString('hex')}`
}

export function generatePairingToken(): string {
  return `ms_pair_${randomBytes(24).toString('hex')}`
}
