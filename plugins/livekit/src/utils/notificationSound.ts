'use client'

let sharedAudioContext: AudioContext | null = null
let lastReactionSoundAt = 0
let lastHandRaiseSoundAt = 0
const REACTION_SOUND_COOLDOWN_MS = 120
const HAND_RAISE_SOUND_COOLDOWN_MS = 180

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
 * Plays a subtle, distinct Web Audio sound effect for participant reactions/likes.
 * Uses a short cooldown to prevent audio clipping during rapid reaction bursts.
 */
export function playReactionSound(emoji: string): void {
  const now = Date.now()
  if (now - lastReactionSoundAt < REACTION_SOUND_COOLDOWN_MS) return
  lastReactionSoundAt = now

  const ctx = getAudioContext()
  if (!ctx) return
  try {
    switch (emoji) {
      case '👍':
        scheduleTone(ctx, { type: 'sine', frequency: 520, startOffset: 0, duration: 0.065, peakGain: 0.12 })
        scheduleTone(ctx, { type: 'sine', frequency: 780, startOffset: 0.055, duration: 0.095, peakGain: 0.12 })
        break
      case '❤️':
        scheduleTone(ctx, { type: 'sine', frequency: 587.33, startOffset: 0, duration: 0.09, peakGain: 0.12 })
        scheduleTone(ctx, { type: 'sine', frequency: 880, startOffset: 0.075, duration: 0.16, peakGain: 0.11 })
        break
      case '👏':
        scheduleTone(ctx, { type: 'triangle', frequency: 900, startOffset: 0, duration: 0.035, peakGain: 0.1 })
        scheduleTone(ctx, { type: 'triangle', frequency: 1050, startOffset: 0.05, duration: 0.035, peakGain: 0.1 })
        scheduleTone(ctx, { type: 'triangle', frequency: 1150, startOffset: 0.1, duration: 0.035, peakGain: 0.1 })
        break
      case '🎉':
        scheduleTone(ctx, { type: 'triangle', frequency: 523.25, startOffset: 0, duration: 0.055, peakGain: 0.1 })
        scheduleTone(ctx, { type: 'triangle', frequency: 659.25, startOffset: 0.05, duration: 0.055, peakGain: 0.1 })
        scheduleTone(ctx, { type: 'triangle', frequency: 783.99, startOffset: 0.1, duration: 0.065, peakGain: 0.11 })
        scheduleTone(ctx, { type: 'triangle', frequency: 1046.5, startOffset: 0.15, duration: 0.11, peakGain: 0.12 })
        break
      case '😂':
        scheduleTone(ctx, { type: 'sine', frequency: 660, startOffset: 0, duration: 0.055, peakGain: 0.11 })
        scheduleTone(ctx, { type: 'sine', frequency: 784, startOffset: 0.06, duration: 0.06, peakGain: 0.11 })
        scheduleTone(ctx, { type: 'sine', frequency: 660, startOffset: 0.12, duration: 0.08, peakGain: 0.1 })
        break
      case '🦁':
        scheduleTone(ctx, { type: 'sawtooth', frequency: 146.83, startOffset: 0, duration: 0.22, peakGain: 0.09 })
        scheduleTone(ctx, { type: 'sawtooth', frequency: 196, startOffset: 0.05, duration: 0.22, peakGain: 0.09 })
        scheduleTone(ctx, { type: 'triangle', frequency: 392, startOffset: 0.1, duration: 0.22, peakGain: 0.12 })
        scheduleTone(ctx, { type: 'triangle', frequency: 587.33, startOffset: 0.16, duration: 0.28, peakGain: 0.13 })
        break
      case '👑':
        scheduleTone(ctx, { type: 'triangle', frequency: 523.25, startOffset: 0, duration: 0.09, peakGain: 0.11 })
        scheduleTone(ctx, { type: 'triangle', frequency: 659.25, startOffset: 0.06, duration: 0.1, peakGain: 0.11 })
        scheduleTone(ctx, { type: 'triangle', frequency: 783.99, startOffset: 0.12, duration: 0.12, peakGain: 0.12 })
        scheduleTone(ctx, { type: 'triangle', frequency: 1046.5, startOffset: 0.18, duration: 0.2, peakGain: 0.13 })
        break
      case '🚀':
        scheduleTone(ctx, { type: 'sine', frequency: 330, startOffset: 0, duration: 0.07, peakGain: 0.1 })
        scheduleTone(ctx, { type: 'sine', frequency: 523.25, startOffset: 0.05, duration: 0.08, peakGain: 0.11 })
        scheduleTone(ctx, { type: 'sine', frequency: 880, startOffset: 0.1, duration: 0.09, peakGain: 0.12 })
        scheduleTone(ctx, { type: 'sine', frequency: 1318.5, startOffset: 0.15, duration: 0.14, peakGain: 0.12 })
        break
      case '💎':
        scheduleTone(ctx, { type: 'sine', frequency: 1046.5, startOffset: 0, duration: 0.09, peakGain: 0.1 })
        scheduleTone(ctx, { type: 'sine', frequency: 1318.5, startOffset: 0.06, duration: 0.11, peakGain: 0.11 })
        scheduleTone(ctx, { type: 'sine', frequency: 1567.98, startOffset: 0.12, duration: 0.18, peakGain: 0.12 })
        break
      case '🌟':
        scheduleTone(ctx, { type: 'sine', frequency: 783.99, startOffset: 0, duration: 0.08, peakGain: 0.1 })
        scheduleTone(ctx, { type: 'sine', frequency: 1174.66, startOffset: 0.07, duration: 0.16, peakGain: 0.11 })
        break
      case '🌹':
        scheduleTone(ctx, { type: 'sine', frequency: 523.25, startOffset: 0, duration: 0.12, peakGain: 0.1 })
        scheduleTone(ctx, { type: 'sine', frequency: 659.25, startOffset: 0.09, duration: 0.16, peakGain: 0.1 })
        break
      case '💯':
        scheduleTone(ctx, { type: 'triangle', frequency: 587.33, startOffset: 0, duration: 0.07, peakGain: 0.11 })
        scheduleTone(ctx, { type: 'triangle', frequency: 880, startOffset: 0.06, duration: 0.14, peakGain: 0.12 })
        break
      case '🫶':
        scheduleTone(ctx, { type: 'sine', frequency: 493.88, startOffset: 0, duration: 0.1, peakGain: 0.1 })
        scheduleTone(ctx, { type: 'sine', frequency: 659.25, startOffset: 0.07, duration: 0.12, peakGain: 0.11 })
        scheduleTone(ctx, { type: 'sine', frequency: 987.77, startOffset: 0.14, duration: 0.18, peakGain: 0.1 })
        break
      case '🔥':
      default:
        scheduleTone(ctx, { type: 'triangle', frequency: 493.88, startOffset: 0, duration: 0.075, peakGain: 0.11 })
        scheduleTone(ctx, { type: 'triangle', frequency: 739.99, startOffset: 0.065, duration: 0.12, peakGain: 0.12 })
        break
    }
  } catch {
    // Ignore audio scheduling errors
  }
}

/**
 * Plays a gentle ascending two-note sine chime when a participant raises their hand.
 * Distinct from lobby knock, room join, and reaction sound effects.
 */
export function playHandRaiseSound(): void {
  const now = Date.now()
  if (now - lastHandRaiseSoundAt < HAND_RAISE_SOUND_COOLDOWN_MS) return
  lastHandRaiseSoundAt = now

  const ctx = getAudioContext()
  if (!ctx) return
  try {
    scheduleTone(ctx, {
      type: 'sine',
      frequency: 659.25, // E5
      startOffset: 0,
      duration: 0.09,
      peakGain: 0.13,
    })
    scheduleTone(ctx, {
      type: 'sine',
      frequency: 783.99, // G5
      startOffset: 0.095,
      duration: 0.16,
      peakGain: 0.13,
    })
  } catch {
    // Ignore audio scheduling errors
  }
}

/**
 * Resets the cached Web Audio context (used by tests for clean isolation).
 */
export function resetNotificationAudioContext(): void {
  lastReactionSoundAt = 0
  lastHandRaiseSoundAt = 0
  if (sharedAudioContext && typeof sharedAudioContext.close === 'function') {
    try {
      void sharedAudioContext.close()
    } catch {
      // ignore
    }
  }
  sharedAudioContext = null
}
