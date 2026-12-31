'use client'

let sharedAudioContext: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioCtx) return null
  try {
    if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
      sharedAudioContext = new AudioCtx()
    }
    if (sharedAudioContext.state === 'suspended' && typeof sharedAudioContext.resume === 'function') {
      void sharedAudioContext.resume().catch(() => {
        // Ignore autoplay restrictions before first user gesture
      })
    }
    return sharedAudioContext
  } catch {
    return null
  }
}

function scheduleTone(
  ctx: AudioContext,
  options: {
    type: OscillatorType
    frequency: number
    startOffset: number
    duration: number
    peakGain: number
  },
): void {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  const startAt = ctx.currentTime + options.startOffset
  const endAt = startAt + options.duration

  osc.type = options.type
  osc.frequency.setValueAtTime(options.frequency, startAt)

  gain.gain.setValueAtTime(0.0001, startAt)
  gain.gain.linearRampToValueAtTime(options.peakGain, startAt + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, endAt)

  osc.connect(gain)
  gain.connect(ctx.destination)

  osc.start(startAt)
  osc.stop(endAt + 0.02)
}

/**
 * Plays a soft two-tone ascending doorbell knock when a participant enters the lobby.
 * Safe in SSR, tests, and autoplay-restricted browsers.
 */
export function playLobbyJoinSound(): void {
  const ctx = getAudioContext()
  if (!ctx) return
  try {
    scheduleTone(ctx, {
      type: 'sine',
      frequency: 523.25, // C5
      startOffset: 0,
      duration: 0.13,
      peakGain: 0.16,
    })
    scheduleTone(ctx, {
      type: 'sine',
      frequency: 659.25, // E5
      startOffset: 0.14,
      duration: 0.22,
      peakGain: 0.16,
    })
  } catch {
    // Ignore audio scheduling errors
  }
}

/**
 * Plays a distinct crisp 3-note entry chime when a participant joins the room directly
 * (when waiting room / lobby is not enabled).
 * Safe in SSR, tests, and autoplay-restricted browsers.
 */
export function playRoomJoinSound(): void {
  const ctx = getAudioContext()
  if (!ctx) return
  try {
    scheduleTone(ctx, {
      type: 'triangle',
      frequency: 440, // A4
      startOffset: 0,
      duration: 0.075,
      peakGain: 0.14,
    })
    scheduleTone(ctx, {
      type: 'triangle',
      frequency: 587.33, // D5
      startOffset: 0.08,
      duration: 0.075,
      peakGain: 0.14,
    })
    scheduleTone(ctx, {
      type: 'triangle',
      frequency: 880, // A5
      startOffset: 0.16,
      duration: 0.16,
      peakGain: 0.14,
    })
  } catch {
    // Ignore audio scheduling errors
  }
}

/**
 * Resets the cached Web Audio context (used by tests for clean isolation).
 */
export function resetNotificationAudioContext(): void {
  if (sharedAudioContext && typeof sharedAudioContext.close === 'function') {
    try {
      void sharedAudioContext.close()
    } catch {
      // ignore
    }
  }
  sharedAudioContext = null
}
