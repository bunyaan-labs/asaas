import crypto from 'crypto'
import type { GlobalAfterReadHook, GlobalBeforeChangeHook } from 'payload'

// ──────────────────────────────────────────────────────────
// Field-level Encryption — AES-256-GCM
// ──────────────────────────────────────────────────────────
// Purpose: Encrypt sensitive fields (API keys, secrets) before saving to DB.
// Even if the database is compromised, encrypted values are unreadable
// without the FIELD_ENCRYPTION_KEY stored in .env.
//
// Format in DB: "enc:<iv_hex>:<auth_tag_hex>:<ciphertext_hex>"
// ──────────────────────────────────────────────────────────

const ALGORITHM = 'aes-256-gcm'
const PREFIX = 'enc:'
const IV_LENGTH = 16

/**
 * Get the encryption key from environment.
 * Returns null if not configured (encryption disabled).
 */
function getEncryptionKey(): Buffer | null {
  const keyHex = process.env.FIELD_ENCRYPTION_KEY
  if (!keyHex) return null

  const key = Buffer.from(keyHex, 'hex')
  if (key.length !== 32) {
    console.warn(
      '[Encryption] FIELD_ENCRYPTION_KEY must be 64 hex chars (32 bytes). Encryption disabled.',
    )
    return null
  }
  return key
}

/**
 * Encrypt a plaintext string using AES-256-GCM.
 * Returns the original value if encryption key is missing or value is already encrypted.
 */
export function encryptValue(plaintext: string): string {
  if (!plaintext || plaintext.startsWith(PREFIX)) return plaintext

  const key = getEncryptionKey()
  if (!key) return plaintext

  const iv = crypto.randomBytes(IV_LENGTH)
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv)

  let encrypted = cipher.update(plaintext, 'utf8', 'hex')
  encrypted += cipher.final('hex')
  const authTag = cipher.getAuthTag().toString('hex')

  return `${PREFIX}${iv.toString('hex')}:${authTag}:${encrypted}`
}

/**
 * Decrypt an encrypted string back to plaintext.
 * Returns the original value if not encrypted or encryption key is missing.
 */
export function decryptValue(ciphertext: string): string {
  if (!ciphertext || !ciphertext.startsWith(PREFIX)) return ciphertext

  const key = getEncryptionKey()
  if (!key) return ciphertext

  try {
    const payload = ciphertext.slice(PREFIX.length)
    const [ivHex, authTagHex, encrypted] = payload.split(':')

    if (!ivHex || !authTagHex || !encrypted) return ciphertext

    const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(ivHex, 'hex'))
    decipher.setAuthTag(Buffer.from(authTagHex, 'hex'))

    let decrypted = decipher.update(encrypted, 'hex', 'utf8')
    decrypted += decipher.final('utf8')

    return decrypted
  } catch {
    console.error('[Encryption] Failed to decrypt value. Key may have changed.')
    return ciphertext
  }
}

// ──────────────────────────────────────────────────────────
// Fields to encrypt/decrypt
// ──────────────────────────────────────────────────────────

/** Dot-notation paths to sensitive fields inside Settings global */
const ENCRYPTED_FIELD_PATHS = [
  'payments.stripe.secretKey',
  'payments.stripe.webhookSecret',
  'payments.paypal.clientSecret',
  'cloudflareTurnstile.secretKey',
  'fxApiConfig.apiKey',
] as const

// ──────────────────────────────────────────────────────────
// Helpers — get/set nested values by dot-notation path
// ──────────────────────────────────────────────────────────

function getNestedValue(obj: Record<string, any>, path: string): string | undefined {
  let current: any = obj
  for (const key of path.split('.')) {
    if (current === undefined || current === null) return undefined
    current = current[key]
  }
  return current as string | undefined
}

function setNestedValue(obj: Record<string, any>, path: string, value: string): void {
  const keys = path.split('.')
  const lastKey = keys.pop()!
  let current: any = obj

  for (const key of keys) {
    if (current[key] === undefined || current[key] === null) {
      current[key] = {}
    }
    current = current[key]
  }
  current[lastKey] = value
}

// ──────────────────────────────────────────────────────────
// PayloadCMS Hooks
// ──────────────────────────────────────────────────────────

/**
 * beforeChange hook: Encrypt sensitive fields before saving to database.
 */
export const encryptSettingsFields: GlobalBeforeChangeHook = ({ data }) => {
  for (const path of ENCRYPTED_FIELD_PATHS) {
    const value = getNestedValue(data, path)
    if (value && !value.startsWith(PREFIX)) {
      setNestedValue(data, path, encryptValue(value))
    }
  }
  return data
}

/**
 * afterRead hook: Decrypt sensitive fields when reading from database.
 */
export const decryptSettingsFields: GlobalAfterReadHook = ({ doc }) => {
  for (const path of ENCRYPTED_FIELD_PATHS) {
    const value = getNestedValue(doc, path)
    if (value && value.startsWith(PREFIX)) {
      setNestedValue(doc, path, decryptValue(value))
    }
  }
  return doc
}
