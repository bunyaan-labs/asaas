import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import {
  LIVEKIT_DATA_TOPICS,
  encodeDataPacket,
  decodeDataPacket,
  type RecordingDataPacket,
} from '../sdk/protocol'
import {
  DEFAULT_RECORDING_AUDIO_BITRATE,
  DEFAULT_RECORDING_FPS,
  DEFAULT_RECORDING_VIDEO_BITRATE,
  pickSupportedRecordingMimeType,
  buildRecordingFilename,
  formatRecordingDuration,
} from '../hooks/useLocalRecording'
import { RecordButton } from '../components/primitives/RecordButton'
import { LIVEKIT_STRINGS } from '../components/i18n'
import { LIVEKIT_RESPONSIVE_CSS } from '../components/responsiveStyles'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const srcDir = path.resolve(__dirname, '..')

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(srcDir, relPath), 'utf8')
}

describe('Host-only local conference recording', () => {
  it('picks best supported mime type, sanitizes filenames, and formats durations', () => {
    expect(
      pickSupportedRecordingMimeType(() => true),
    ).toBe('video/mp4;codecs=avc1.42E01E,mp4a.40.2')
    expect(
      pickSupportedRecordingMimeType((m) => m === 'video/webm;codecs=vp8,opus'),
    ).toBe('video/webm;codecs=vp8,opus')
    expect(
      pickSupportedRecordingMimeType((m) => m === 'video/mp4'),
    ).toBe('video/mp4')
    expect(pickSupportedRecordingMimeType(() => false)).toBe('')

    const fixedDate = new Date('2026-12-31T09:05:07.000Z')
    expect(buildRecordingFilename('team planning / Q4!', 'video/webm;codecs=vp9,opus', fixedDate)).toBe(
      'team-planning-Q4_2026-12-31_09-05-07.webm',
    )
    expect(buildRecordingFilename('demo', 'video/mp4', fixedDate)).toBe(
      'demo_2026-12-31_09-05-07.mp4',
    )

    expect(formatRecordingDuration(0)).toBe('00:00')
    expect(formatRecordingDuration(65)).toBe('01:05')
    expect(formatRecordingDuration(3661)).toBe('1:01:01')
  })

  it('round-trips RecordingDataPacket on canonical recording topic', () => {
    expect(LIVEKIT_DATA_TOPICS.recording).toBe('recording')
    const packet: RecordingDataPacket = {
      type: 'recording',
      action: 'started',
      hostIdentity: 'user_h1',
      hostName: 'Host',
      startedAt: 1700000000000,
      isRecording: true,
    }
    expect(decodeDataPacket<RecordingDataPacket>(encodeDataPacket(packet))).toEqual(packet)
  })

  it('renders RecordButton for idle and active recording states using theme tokens', () => {
    const idleHtml = renderToStaticMarkup(
      React.createElement(RecordButton, {
        isRecording: false,
        onToggle: () => {},
        locale: 'en',
      }),
    )
    expect(idleHtml).toContain('data-testid="lk-record-btn"')
    expect(idleHtml).toContain('aria-pressed="false"')
    expect(idleHtml).toContain('var(--lk-secondary')
    expect(idleHtml).not.toContain('01:05')

    const activeHtml = renderToStaticMarkup(
      React.createElement(RecordButton, {
        isRecording: true,
        durationSeconds: 65,
        onToggle: () => {},
        locale: 'en',
      }),
    )
    expect(activeHtml).toContain('data-testid="lk-record-btn"')
    expect(activeHtml).toContain('aria-pressed="true"')
    expect(activeHtml).toContain('var(--lk-danger')
    expect(activeHtml).toContain('01:05')
  })

  it('enforces host-only local recording contracts, theme safety, UI slot, and EN/AR parity', () => {
    const hookSrc = readSrc('hooks/useLocalRecording.ts')
    expect(hookSrc).toContain('if (!isHost || !enabled || inWaitingRoom || !room || isRecordingRef.current) return')
    expect(hookSrc).toContain('new MediaRecorder(')
    expect(hookSrc).toContain('createMediaStreamDestination()')
    expect(hookSrc).toContain('anchor.download = filename')
    expect(hookSrc).toContain('isHostParticipant(participant, { hostId })')
    expect(hookSrc).toContain('RoomEvent.Disconnected')
    expect(hookSrc).not.toContain('removeAllListeners(')
    expect(hookSrc).toContain('.off(')
    // Purely local — no upload/fetch call inside the local recording hook
    expect(hookSrc).not.toContain('fetch(')

    const confSrc = readSrc('components/composite/LiveConference.tsx')
    expect(confSrc).toContain('useLocalRecording')
    expect(confSrc).toContain('isHost && enableRecording')
    expect(confSrc).toContain('data-testid="lk-recording-indicator"')
    expect(confSrc).toContain('data-testid="lk-recording-saved"')
    expect(confSrc).toContain('slots.RecordButton')

    const uiCtxSrc = readSrc('components/uiContext.ts')
    expect(uiCtxSrc).toContain('RecordButton: React.ComponentType<RecordButtonProps>')

    const btnSrc = readSrc('components/primitives/RecordButton.tsx')
    expect(btnSrc).toContain('lkTheme.dangerText')
    expect(btnSrc).toContain('lkTheme.secondaryText')
    expect(btnSrc).not.toMatch(/#[0-9a-fA-F]{3,8}/)

    expect(LIVEKIT_RESPONSIVE_CSS).toContain('@keyframes lk-rec-pulse')
    expect(LIVEKIT_RESPONSIVE_CSS).toContain('.lk-rec-dot')

    const keys = [
      'recording',
      'recordingActive',
      'recordingStartedTitle',
      'recordingStartedMsg',
      'recordingStartedBy',
      'recordingStreamingToDisk',
      'recordingSaved',
      'recordingUnsupported',
      'downloadRecording',
    ] as const
    expect(Object.keys(LIVEKIT_STRINGS.ar).sort()).toEqual(Object.keys(LIVEKIT_STRINGS.en).sort())
    for (const k of keys) {
      expect(LIVEKIT_STRINGS.en[k].trim().length).toBeGreaterThan(0)
      expect(LIVEKIT_STRINGS.ar[k].trim().length).toBeGreaterThan(0)
    }
  })

  it('uses optimized MP4 compression defaults, direct-to-disk streaming, and broadcasts recording notice to all participants', () => {
    expect(DEFAULT_RECORDING_VIDEO_BITRATE).toBeLessThanOrEqual(1_200_000)
    expect(DEFAULT_RECORDING_AUDIO_BITRATE).toBeLessThanOrEqual(64_000)
    expect(DEFAULT_RECORDING_FPS).toBe(15)

    const hookSrc = readSrc('hooks/useLocalRecording.ts')
    expect(hookSrc).toContain('videoBitsPerSecond')
    expect(hookSrc).toContain('audioBitsPerSecond')
    expect(hookSrc).toContain('showSaveFilePicker')
    expect(hookSrc).toContain('createWritable()')
    expect(hookSrc).toContain('writable.write(')
    expect(hookSrc).toContain('writable.close()')
    expect(hookSrc).toContain("err.name === 'AbortError'")
    expect(hookSrc).toContain('savedDirectlyToDisk')
    expect(hookSrc).toContain('recordingHostIdRef')
    expect(hookSrc).toContain('handleParticipantConnected')
    expect(hookSrc).toContain("action: 'sync_state'")
    expect(hookSrc).not.toContain('fetch(')

    const confSrc = readSrc('components/composite/LiveConference.tsx')
    expect(confSrc).toContain('data-testid="lk-recording-started-notice"')
    expect(confSrc).toContain('role="alert"')
    expect(confSrc).toContain('Boolean(localRecording.lastRecording.downloadUrl)')
    expect(confSrc).toContain('t.recordingStartedBy')
    expect(confSrc).toContain('t.recordingStreamingToDisk')

    const studioSrc = readSrc('components/composite/LiveStreamStudio.tsx')
    expect(studioSrc).toContain('Boolean(localRecording.lastRecording.downloadUrl)')

    const playerSrc = readSrc('components/composite/LiveStreamPlayer.tsx')
    expect(playerSrc).toContain('useLocalRecording')
    expect(playerSrc).toContain('data-testid="lk-recording-indicator"')
    expect(playerSrc).toContain('data-testid="lk-recording-started-notice"')
    expect(playerSrc).toContain('role="alert"')
  })
})
