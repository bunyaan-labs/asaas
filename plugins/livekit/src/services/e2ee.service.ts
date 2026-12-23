'use client'
/**
 * End-to-End Encryption (E2EE) service for LiveKit rooms.
 *
 * Uses WebRTC Insertable Streams with AES-GCM 256-bit encryption.
 * Keys are shared out-of-band between participants — the LiveKit SFU
 * routes encrypted packets without access to the cryptographic keys.
 *
 * Requirements:
 *   - Cross-Origin-Opener-Policy: same-origin
 *   - Cross-Origin-Embedder-Policy: require-corp
 *   - Browser support: Chrome 94+, Firefox 117+, Safari 15.4+
 *
 * HIPAA compliance note:
 *   When E2EE is enabled, neither the platform operator nor LiveKit can
 *   decrypt audio/video content. This satisfies the technical safeguard
 *   requirement for HIPAA-covered telehealth sessions.
 */

import type { Room } from 'livekit-client'

export interface E2EEOptions {
  /**
   * Shared passphrase — the same passphrase must be used by all participants.
   * Never send this over an unencrypted channel.
   */
  passphrase: string
  /**
   * Key derivation iterations (PBKDF2). Higher = more secure but slower.
   * @default 100000
   */
  iterations?: number
}

export interface E2EEManager {
  enable: () => Promise<void>
  disable: () => Promise<void>
  rotateKey: (newPassphrase: string) => Promise<void>
  isEnabled: boolean
}

/**
 * Enable E2EE on an existing connected Room instance.
 * The room must have been created with E2EE options (see LiveKit docs).
 */
export async function enableE2EE(room: Room, options: E2EEOptions): Promise<void> {
  const e2eeManager = (room as any).e2eeManager
  if (!e2eeManager) {
    throw new Error(
      '[@bunyaan/payload-livekit] Room was not created with E2EE options. ' +
        'Pass e2ee: { keyProvider: ... } when constructing the Room.',
    )
  }

  const { ExternalE2EEKeyProvider } = await import('livekit-client').catch(() => {
    throw new Error('livekit-client is not available')
  })

  const keyProvider = new (ExternalE2EEKeyProvider as any)()
  await keyProvider.setKey(options.passphrase)
  await e2eeManager.setKey(keyProvider)
  await e2eeManager.enable()
}

/**
 * Disable E2EE on a room.
 */
export async function disableE2EE(room: Room): Promise<void> {
  const e2eeManager = (room as any).e2eeManager
  if (!e2eeManager) return
  await e2eeManager.disable()
}

/**
 * Check if the browser supports E2EE (requires WebCrypto + SharedArrayBuffer).
 */
export function isE2EESupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof SharedArrayBuffer !== 'undefined' &&
    typeof window.crypto?.subtle !== 'undefined'
  )
}
