'use client'
/**
 * End-to-End Encryption (E2EE) browser helpers for LiveKit rooms.
 *
 * Uses WebRTC Insertable Streams with AES-GCM encryption via LiveKit's
 * `ExternalE2EEKeyProvider` and a dedicated E2EE Web Worker.
 *
 * NOTE: Client-only module. Exported from `@bunyaan/payload-livekit/client`
 * and `@bunyaan/payload-livekit/ui` (never from `/server`).
 */

import { ExternalE2EEKeyProvider, type Room } from 'livekit-client'

export interface E2EEOptions {
  /** Shared passphrase — must match across all participants in the room. */
  passphrase: string
}

export interface E2EERoomConfig {
  keyProvider: ExternalE2EEKeyProvider
  worker: Worker
}

type E2EERoom = Room & {
  setE2EEEnabled?: (enabled: boolean) => Promise<void>
  e2eeManager?: {
    keyProvider?: ExternalE2EEKeyProvider
  }
}

/**
 * Builds the `e2ee` option object to pass into `new Room({ e2ee })`.
 */
export async function createE2EEOptions(
  passphrase: string,
  worker: Worker,
): Promise<E2EERoomConfig> {
  const keyProvider = new ExternalE2EEKeyProvider()
  await keyProvider.setKey(passphrase)
  return { keyProvider, worker }
}

/**
 * Enables E2EE on a `Room` that was constructed with `e2ee: { keyProvider, worker }`
 * (or via `<LiveRoomProvider e2ee={{ passphrase, worker }}>`).
 */
export async function enableE2EE(
  room: Room,
  options: E2EEOptions & { keyProvider?: ExternalE2EEKeyProvider },
): Promise<void> {
  const e2eeRoom = room as E2EERoom
  if (typeof e2eeRoom.setE2EEEnabled !== 'function') {
    throw new Error(
      '[@bunyaan/payload-livekit] Room was not created with E2EE options. ' +
        'Pass e2ee: { passphrase, worker } to <LiveRoomProvider> or construct Room with createE2EEOptions().',
    )
  }

  const keyProvider = options.keyProvider ?? e2eeRoom.e2eeManager?.keyProvider
  if (keyProvider) {
    await keyProvider.setKey(options.passphrase)
  }
  await e2eeRoom.setE2EEEnabled(true)
}

/**
 * Disables E2EE on a room.
 */
export async function disableE2EE(room: Room): Promise<void> {
  const e2eeRoom = room as E2EERoom
  if (typeof e2eeRoom.setE2EEEnabled !== 'function') return
  await e2eeRoom.setE2EEEnabled(false)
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
