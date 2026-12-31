'use client'
import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { ConnectionState, RoomEvent, Track, type Participant } from 'livekit-client'
import { LiveRoomContext } from '../components/primitives/LiveRoomProvider'
import {
  decodeDataPacket,
  encodeDataPacket,
  LIVEKIT_DATA_TOPICS,
  type RecordingDataPacket,
} from '../sdk/protocol'
import { isBroadcastPublisher, isHostParticipant, isWaitingRoomParticipant } from '../utils/participantRole'
import { findActiveScreenSharer } from '../utils/screenShare'

const CANVAS_WIDTH = 1280
const CANVAS_HEIGHT = 720
const CANVAS_FPS = 20
const VIDEO_BITRATE = 2_500_000

const CANDIDATE_MIME_TYPES = [
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
  'video/mp4;codecs=avc1,mp4a',
  'video/mp4',
] as const

export interface SavedLocalRecording {
  filename: string
  sizeBytes: number
  durationSeconds: number
  mimeType: string
  downloadUrl: string
}

export interface UseLocalRecordingOptions {
  enabled?: boolean
  isHost?: boolean
  hostId?: string
  roomSlug?: string
  /** When true (broadcast mode), record only publishers (host + co-hosts), excluding passive viewers. */
  publishersOnly?: boolean
}

export interface UseLocalRecordingReturn {
  isRecording: boolean
  isRemoteRecording: boolean
  recordingHostName: string | null
  isSupported: boolean
  durationSeconds: number
  error: string | null
  lastRecording: SavedLocalRecording | null
  startRecording: () => Promise<void>
  stopRecording: () => Promise<void>
  toggleRecording: () => Promise<void>
  clearLastRecording: () => void
}

/**
 * Picks the best MediaRecorder mime type supported by the current browser.
 */
export function pickSupportedRecordingMimeType(
  isTypeSupported?: (mime: string) => boolean,
): string {
  const checker =
    isTypeSupported ??
    (typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function'
      ? (mime: string) => MediaRecorder.isTypeSupported(mime)
      : undefined)
  if (!checker) return ''
  for (const mime of CANDIDATE_MIME_TYPES) {
    try {
      if (checker(mime)) return mime
    } catch {
      // Ignore browser quirks
    }
  }
  return ''
}

function pad2(n: number): string {
  return String(Math.floor(n)).padStart(2, '0')
}

/**
 * Generates a safe local download filename for a recorded conference.
 */
export function buildRecordingFilename(
  roomSlug: string,
  mimeType: string,
  now: Date = new Date(),
): string {
  const safeSlug =
    (roomSlug || 'conference')
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'conference'
  const stamp = `${now.getUTCFullYear()}-${pad2(now.getUTCMonth() + 1)}-${pad2(now.getUTCDate())}_${pad2(now.getUTCHours())}-${pad2(now.getUTCMinutes())}-${pad2(now.getUTCSeconds())}`
  const ext = mimeType.toLowerCase().includes('mp4') ? 'mp4' : 'webm'
  return `${safeSlug}_${stamp}.${ext}`
}

/**
 * Formats elapsed recording duration as `MM:SS` (or `H:MM:SS` for >= 1 hour).
 */
export function formatRecordingDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0))
  const hours = Math.floor(safe / 3600)
  const minutes = Math.floor((safe % 3600) / 60)
  const seconds = safe % 60
  if (hours > 0) {
    return `${hours}:${pad2(minutes)}:${pad2(seconds)}`
  }
  return `${pad2(minutes)}:${pad2(seconds)}`
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + w - radius, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius)
  ctx.lineTo(x + w, y + h - radius)
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h)
  ctx.lineTo(x + radius, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
}

function drawVideoFitted(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  mode: 'cover' | 'contain',
): void {
  const vw = video.videoWidth
  const vh = video.videoHeight
  if (!vw || !vh) return

  const srcAspect = vw / vh
  const dstAspect = dw / dh

  if (mode === 'contain') {
    let rw = dw
    let rh = dh
    if (srcAspect > dstAspect) {
      rh = dw / srcAspect
    } else {
      rw = dh * srcAspect
    }
    ctx.drawImage(video, dx + (dw - rw) / 2, dy + (dh - rh) / 2, rw, rh)
    return
  }

  // cover crop
  let sx = 0
  let sy = 0
  let sw = vw
  let sh = vh
  if (srcAspect > dstAspect) {
    sw = vh * dstAspect
    sx = (vw - sw) / 2
  } else {
    sh = vw / dstAspect
    sy = (vh - sh) / 2
  }
  ctx.drawImage(video, sx, sy, sw, sh, dx, dy, dw, dh)
}

function getParticipantVideoTrack(
  participant: Participant,
  source: Track.Source,
): MediaStreamTrack | null {
  const pub = participant.getTrackPublication(source)
  if (!pub || pub.isMuted) return null
  const track = pub.videoTrack ?? (pub.track?.kind === Track.Kind.Video ? pub.track : undefined)
  const mst = (track as { mediaStreamTrack?: MediaStreamTrack } | undefined)?.mediaStreamTrack
  if (!mst || mst.readyState === 'ended') return null
  return mst
}

export function useLocalRecording(
  options: UseLocalRecordingOptions = {},
): UseLocalRecordingReturn {
  const { enabled = true, isHost = false, hostId, roomSlug = 'conference', publishersOnly = false } = options
  const ctx = useContext(LiveRoomContext)
  const room = ctx?.room ?? null
  const inWaitingRoom = Boolean(ctx?.inWaitingRoom)

  const [isRecording, setIsRecording] = useState(false)
  const [isRemoteRecording, setIsRemoteRecording] = useState(false)
  const [recordingHostName, setRecordingHostName] = useState<string | null>(null)
  const [recordingHostId, setRecordingHostId] = useState<string | null>(null)
  const [durationSeconds, setDurationSeconds] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [lastRecording, setLastRecording] = useState<SavedLocalRecording | null>(null)

  const isSupported =
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    typeof HTMLCanvasElement !== 'undefined'

  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const startedAtRef = useRef<number | null>(null)
  const drawTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const durationTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const audioDestRef = useRef<MediaStreamAudioDestinationNode | null>(null)
  const audioSourcesRef = useRef<Map<string, MediaStreamAudioSourceNode>>(new Map())
  const videoElsRef = useRef<Map<string, HTMLVideoElement>>(new Map())
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const combinedStreamRef = useRef<MediaStream | null>(null)
  const isRecordingRef = useRef(false)
  const stoppingRef = useRef(false)
  const lastDownloadUrlRef = useRef<string | null>(null)

  isRecordingRef.current = isRecording

  const publishPacket = useCallback(
    (packet: RecordingDataPacket) => {
      if (!room || room.state !== ConnectionState.Connected || !room.localParticipant) return
      void room.localParticipant
        .publishData(encodeDataPacket(packet), {
          reliable: true,
          topic: LIVEKIT_DATA_TOPICS.recording,
        })
        .catch(() => {
          // Ignore transient publish errors while reconnecting
        })
    },
    [room],
  )

  const stopDurationTimer = useCallback(() => {
    if (durationTimerRef.current) {
      clearInterval(durationTimerRef.current)
      durationTimerRef.current = null
    }
  }, [])

  const startDurationTimer = useCallback(
    (startedAt: number) => {
      stopDurationTimer()
      startedAtRef.current = startedAt
      setDurationSeconds(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)))
      durationTimerRef.current = setInterval(() => {
        if (startedAtRef.current === null) return
        setDurationSeconds(Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000)))
      }, 1000)
    },
    [stopDurationTimer],
  )

  const syncAudioMix = useCallback(() => {
    const audioCtx = audioCtxRef.current
    const dest = audioDestRef.current
    if (!audioCtx || !dest || !room) return

    const activeTracks = new Map<string, MediaStreamTrack>()

    const addAudioTrack = (track: MediaStreamTrack | undefined | null) => {
      if (!track || track.kind !== 'audio' || track.readyState === 'ended') return
      activeTracks.set(track.id, track)
    }

    const lp = room.localParticipant
    if (lp) {
      const micPub = lp.getTrackPublication(Track.Source.Microphone)
      if (micPub && !micPub.isMuted) {
        addAudioTrack((micPub.audioTrack as { mediaStreamTrack?: MediaStreamTrack } | undefined)?.mediaStreamTrack)
      }
      const ssAudioPub = lp.getTrackPublication(Track.Source.ScreenShareAudio)
      if (ssAudioPub && !ssAudioPub.isMuted) {
        addAudioTrack((ssAudioPub.audioTrack as { mediaStreamTrack?: MediaStreamTrack } | undefined)?.mediaStreamTrack)
      }
    }

    for (const rp of room.remoteParticipants.values()) {
      if (isWaitingRoomParticipant(rp)) continue
      for (const pub of rp.audioTrackPublications.values()) {
        if (pub.isSubscribed && !pub.isMuted && pub.audioTrack) {
          addAudioTrack((pub.audioTrack as { mediaStreamTrack?: MediaStreamTrack }).mediaStreamTrack)
        }
      }
    }

    // Disconnect ended/removed tracks
    for (const [id, node] of Array.from(audioSourcesRef.current.entries())) {
      if (!activeTracks.has(id)) {
        try {
          node.disconnect()
        } catch {
          // ignore
        }
        audioSourcesRef.current.delete(id)
      }
    }

    // Connect newly active tracks
    for (const [id, mst] of activeTracks.entries()) {
      if (audioSourcesRef.current.has(id)) continue
      try {
        const source = audioCtx.createMediaStreamSource(new MediaStream([mst]))
        source.connect(dest)
        audioSourcesRef.current.set(id, source)
      } catch {
        // Ignore unsupported audio track errors
      }
    }
  }, [room])

  const cleanupMediaPipeline = useCallback(() => {
    if (drawTimerRef.current) {
      clearInterval(drawTimerRef.current)
      drawTimerRef.current = null
    }
    for (const video of videoElsRef.current.values()) {
      try {
        video.pause()
        video.srcObject = null
      } catch {
        // ignore
      }
    }
    videoElsRef.current.clear()

    for (const node of audioSourcesRef.current.values()) {
      try {
        node.disconnect()
      } catch {
        // ignore
      }
    }
    audioSourcesRef.current.clear()

    if (audioCtxRef.current && typeof audioCtxRef.current.close === 'function') {
      try {
        void audioCtxRef.current.close()
      } catch {
        // ignore
      }
    }
    audioCtxRef.current = null
    audioDestRef.current = null

    if (combinedStreamRef.current) {
      for (const t of combinedStreamRef.current.getTracks()) {
        try {
          t.stop()
        } catch {
          // ignore
        }
      }
      combinedStreamRef.current = null
    }
    canvasRef.current = null
    recorderRef.current = null
  }, [])

  const finalizeAndDownload = useCallback(
    (mimeType: string) => {
      const duration =
        startedAtRef.current !== null
          ? Math.max(0, Math.round((Date.now() - startedAtRef.current) / 1000))
          : durationSeconds
      const chunks = chunksRef.current
      chunksRef.current = []

      cleanupMediaPipeline()
      stopDurationTimer()
      startedAtRef.current = null
      stoppingRef.current = false
      setIsRecording(false)
      setDurationSeconds(0)

      if (room?.localParticipant) {
        publishPacket({
          type: 'recording',
          action: 'stopped',
          hostIdentity: room.localParticipant.identity,
          hostName: room.localParticipant.name || room.localParticipant.identity,
        })
      }

      if (chunks.length === 0) return

      const effectiveMime = mimeType || chunks[0]?.type || 'video/webm'
      const blob = new Blob(chunks, { type: effectiveMime })
      if (blob.size === 0) return

      const filename = buildRecordingFilename(roomSlug, effectiveMime)
      const downloadUrl = URL.createObjectURL(blob)

      if (lastDownloadUrlRef.current) {
        try {
          URL.revokeObjectURL(lastDownloadUrlRef.current)
        } catch {
          // ignore
        }
      }
      lastDownloadUrlRef.current = downloadUrl

      setLastRecording({
        filename,
        sizeBytes: blob.size,
        durationSeconds: duration,
        mimeType: effectiveMime,
        downloadUrl,
      })

      try {
        const anchor = document.createElement('a')
        anchor.href = downloadUrl
        anchor.download = filename
        anchor.style.display = 'none'
        document.body.appendChild(anchor)
        anchor.click()
        document.body.removeChild(anchor)
      } catch {
        // Host can still click the saved Download link in the UI bar
      }
    },
    [cleanupMediaPipeline, durationSeconds, publishPacket, room, roomSlug, stopDurationTimer],
  )

  const stopRecording = useCallback(async () => {
    const recorder = recorderRef.current
    if (!recorder || stoppingRef.current) return
    stoppingRef.current = true
    try {
      if (recorder.state !== 'inactive') {
        recorder.stop()
      } else {
        finalizeAndDownload(recorder.mimeType || 'video/webm')
      }
    } catch {
      finalizeAndDownload(recorder.mimeType || 'video/webm')
    }
  }, [finalizeAndDownload])

  const startRecording = useCallback(async () => {
    if (!isHost || !enabled || inWaitingRoom || !room || isRecordingRef.current) return
    setError(null)

    if (!isSupported) {
      setError('Local recording is not supported in this browser.')
      return
    }

    const canvas = document.createElement('canvas')
    canvas.width = CANVAS_WIDTH
    canvas.height = CANVAS_HEIGHT
    const canvasCtx = canvas.getContext('2d')
    if (!canvasCtx || typeof (canvas as { captureStream?: (fps?: number) => MediaStream }).captureStream !== 'function') {
      setError('Local recording is not supported in this browser.')
      return
    }

    canvasRef.current = canvas

    // Audio mixer (includes silent keep-alive so audio track persists even when muted)
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    let audioTracks: MediaStreamTrack[] = []
    if (AudioCtx) {
      try {
        const audioCtx = new AudioCtx()
        if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
          await audioCtx.resume().catch(() => {})
        }
        const dest = audioCtx.createMediaStreamDestination()
        const osc = audioCtx.createOscillator()
        const silentGain = audioCtx.createGain()
        silentGain.gain.value = 0
        osc.connect(silentGain)
        silentGain.connect(dest)
        osc.start()

        audioCtxRef.current = audioCtx
        audioDestRef.current = dest
        syncAudioMix()
        audioTracks = dest.stream.getAudioTracks()
      } catch {
        // Proceed with video-only recording if Web Audio cannot initialize
      }
    }

    const getVideoEl = (key: string, track: MediaStreamTrack): HTMLVideoElement => {
      let video = videoElsRef.current.get(key)
      if (!video) {
        video = document.createElement('video')
        video.muted = true
        video.playsInline = true
        video.autoplay = true
        videoElsRef.current.set(key, video)
      }
      const existingStream = video.srcObject as MediaStream | null
      const existingTrack = existingStream?.getVideoTracks?.()[0]
      if (existingTrack !== track) {
        video.srcObject = new MediaStream([track])
        void video.play().catch(() => {})
      }
      return video
    }

    const drawParticipantTile = (
      p: Participant,
      x: number,
      y: number,
      w: number,
      h: number,
    ) => {
      canvasCtx.save()
      drawRoundedRect(canvasCtx, x, y, w, h, 10)
      canvasCtx.clip()

      canvasCtx.fillStyle = '#1e293b'
      canvasCtx.fillRect(x, y, w, h)

      const camTrack = getParticipantVideoTrack(p, Track.Source.Camera)
      if (camTrack) {
        const video = getVideoEl(`cam_${p.identity}`, camTrack)
        if (video.readyState >= 2) {
          drawVideoFitted(canvasCtx, video, x, y, w, h, 'cover')
        }
      } else {
        const displayName = p.name || p.identity || '?'
        const radius = Math.max(16, Math.min(w, h) * 0.2)
        canvasCtx.fillStyle = '#4f46e5'
        canvasCtx.beginPath()
        canvasCtx.arc(x + w / 2, y + h / 2, radius, 0, Math.PI * 2)
        canvasCtx.fill()
        canvasCtx.fillStyle = '#ffffff'
        canvasCtx.font = `700 ${Math.round(radius * 0.9)}px system-ui, -apple-system, sans-serif`
        canvasCtx.textAlign = 'center'
        canvasCtx.textBaseline = 'middle'
        canvasCtx.fillText(displayName[0]?.toUpperCase() ?? '?', x + w / 2, y + h / 2)
      }

      const label = p.name || p.identity || ''
      if (label) {
        canvasCtx.font = '600 13px system-ui, -apple-system, sans-serif'
        const textWidth = canvasCtx.measureText(label).width
        const pillW = Math.min(w - 16, textWidth + 16)
        const pillH = 24
        drawRoundedRect(canvasCtx, x + 8, y + h - pillH - 8, pillW, pillH, 6)
        canvasCtx.fillStyle = 'rgba(15, 23, 42, 0.78)'
        canvasCtx.fill()
        canvasCtx.fillStyle = '#ffffff'
        canvasCtx.textAlign = 'left'
        canvasCtx.textBaseline = 'middle'
        canvasCtx.fillText(label, x + 16, y + h - pillH / 2 - 8, pillW - 16)
      }

      canvasCtx.restore()
    }

    const drawFrame = () => {
      canvasCtx.fillStyle = '#0f172a'
      canvasCtx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)

      const remotes = Array.from(room.remoteParticipants.values()).filter(
        (p) => !isWaitingRoomParticipant(p) && (!publishersOnly || isBroadcastPublisher(p, { hostId })),
      )
      const participants: Participant[] = room.localParticipant
        ? [room.localParticipant, ...remotes]
        : remotes

      const activeKeys = new Set<string>()
      const screenSharer = findActiveScreenSharer(remotes, room.localParticipant)
      const pad = 12
      const gap = 10

      if (screenSharer) {
        const ssTrack = getParticipantVideoTrack(screenSharer, Track.Source.ScreenShare)
        const mainW = Math.floor((CANVAS_WIDTH - pad * 2 - gap) * 0.78)
        const mainH = CANVAS_HEIGHT - pad * 2
        if (ssTrack) {
          const key = `ss_${screenSharer.identity}`
          activeKeys.add(key)
          canvasCtx.save()
          drawRoundedRect(canvasCtx, pad, pad, mainW, mainH, 10)
          canvasCtx.clip()
          canvasCtx.fillStyle = '#020617'
          canvasCtx.fillRect(pad, pad, mainW, mainH)
          const video = getVideoEl(key, ssTrack)
          if (video.readyState >= 2) {
            drawVideoFitted(canvasCtx, video, pad, pad, mainW, mainH, 'contain')
          }
          canvasCtx.restore()
        }

        const stripX = pad + mainW + gap
        const stripW = CANVAS_WIDTH - stripX - pad
        const maxTiles = Math.min(participants.length, 4)
        const tileH = Math.floor((mainH - gap * Math.max(0, maxTiles - 1)) / Math.max(1, maxTiles))
        for (let i = 0; i < maxTiles; i++) {
          const p = participants[i]!
          activeKeys.add(`cam_${p.identity}`)
          drawParticipantTile(p, stripX, pad + i * (tileH + gap), stripW, tileH)
        }
      } else {
        const count = Math.max(1, participants.length)
        const cols = count === 1 ? 1 : count <= 4 ? 2 : 3
        const rows = Math.ceil(count / cols)
        const cellW = Math.floor((CANVAS_WIDTH - pad * 2 - gap * (cols - 1)) / cols)
        const cellH = Math.floor((CANVAS_HEIGHT - pad * 2 - gap * (rows - 1)) / rows)

        participants.forEach((p, idx) => {
          const col = idx % cols
          const row = Math.floor(idx / cols)
          const x = pad + col * (cellW + gap)
          const y = pad + row * (cellH + gap)
          activeKeys.add(`cam_${p.identity}`)
          drawParticipantTile(p, x, y, cellW, cellH)
        })
      }

      // Prune video elements for departed participants
      for (const [key, video] of Array.from(videoElsRef.current.entries())) {
        if (!activeKeys.has(key)) {
          try {
            video.pause()
            video.srcObject = null
          } catch {
            // ignore
          }
          videoElsRef.current.delete(key)
        }
      }
    }

    drawFrame()
    drawTimerRef.current = setInterval(drawFrame, Math.round(1000 / CANVAS_FPS))

    const canvasStream = (canvas as unknown as { captureStream: (fps: number) => MediaStream }).captureStream(CANVAS_FPS)
    const combined = new MediaStream([...canvasStream.getVideoTracks(), ...audioTracks])
    combinedStreamRef.current = combined

    const mimeType = pickSupportedRecordingMimeType()
    try {
      const recorder = new MediaRecorder(
        combined,
        mimeType ? { mimeType, videoBitsPerSecond: VIDEO_BITRATE } : undefined,
      )
      chunksRef.current = []
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data)
        }
      }
      recorder.onstop = () => {
        finalizeAndDownload(recorder.mimeType || mimeType || 'video/webm')
      }
      recorder.onerror = () => {
        setError('Recording encountered an error and was stopped.')
        finalizeAndDownload(recorder.mimeType || mimeType || 'video/webm')
      }

      recorderRef.current = recorder
      recorder.start(1000)

      const startedAt = Date.now()
      stoppingRef.current = false
      setIsRecording(true)
      startDurationTimer(startedAt)

      if (room.localParticipant) {
        publishPacket({
          type: 'recording',
          action: 'started',
          hostIdentity: room.localParticipant.identity,
          hostName: room.localParticipant.name || room.localParticipant.identity,
          startedAt,
          isRecording: true,
        })
      }
    } catch (err) {
      cleanupMediaPipeline()
      setError(err instanceof Error ? err.message : 'Failed to start local recording.')
    }
  }, [
    cleanupMediaPipeline,
    enabled,
    finalizeAndDownload,
    inWaitingRoom,
    isHost,
    isSupported,
    publishPacket,
    room,
    startDurationTimer,
    syncAudioMix,
  ])

  const toggleRecording = useCallback(async () => {
    if (isRecordingRef.current) {
      await stopRecording()
    } else {
      await startRecording()
    }
  }, [startRecording, stopRecording])

  const clearLastRecording = useCallback(() => {
    if (lastDownloadUrlRef.current) {
      try {
        URL.revokeObjectURL(lastDownloadUrlRef.current)
      } catch {
        // ignore
      }
      lastDownloadUrlRef.current = null
    }
    setLastRecording(null)
  }, [])

  // Subscribe to recording broadcasts, audio-mix track changes, and auto-stop on disconnect
  useEffect(() => {
    if (!room || !enabled || inWaitingRoom) return

    const sendSyncRequest = () => {
      if (room.state !== ConnectionState.Connected || !room.localParticipant) return
      if (isRecordingRef.current) return
      publishPacket({
        type: 'recording',
        action: 'sync_request',
        hostIdentity: room.localParticipant.identity,
      })
    }

    const handleData = (
      payload: Uint8Array,
      participant?: {
        identity?: string
        name?: string
        metadata?: string
        isLocal?: boolean
        permissions?: { canPublish?: boolean; canSubscribe?: boolean }
      },
      _kind?: unknown,
      topic?: string,
    ) => {
      if (topic && topic !== LIVEKIT_DATA_TOPICS.recording) return
      if (participant && isWaitingRoomParticipant(participant)) return

      const data = decodeDataPacket<RecordingDataPacket>(payload)
      if (!data || data.type !== 'recording') return

      if (data.action === 'sync_request') {
        if (isRecordingRef.current && room.localParticipant) {
          publishPacket({
            type: 'recording',
            action: 'sync_state',
            hostIdentity: room.localParticipant.identity,
            hostName: room.localParticipant.name || room.localParticipant.identity,
            startedAt: startedAtRef.current ?? Date.now(),
            isRecording: true,
          })
        }
        return
      }

      // Only honor recording status announcements from the room host or server
      if (participant && !isHostParticipant(participant, { hostId })) return

      if (data.action === 'started' || (data.action === 'sync_state' && data.isRecording)) {
        if (isRecordingRef.current) return
        setIsRemoteRecording(true)
        setRecordingHostId(participant?.identity ?? data.hostIdentity)
        setRecordingHostName(participant?.name || data.hostName || 'Host')
        startDurationTimer(
          typeof data.startedAt === 'number' && Number.isFinite(data.startedAt)
            ? data.startedAt
            : Date.now(),
        )
        return
      }

      if (data.action === 'stopped' || (data.action === 'sync_state' && data.isRecording === false)) {
        setIsRemoteRecording(false)
        setRecordingHostId(null)
        setRecordingHostName(null)
        if (!isRecordingRef.current) {
          stopDurationTimer()
          startedAtRef.current = null
          setDurationSeconds(0)
        }
      }
    }

    const handleAudioSync = () => {
      if (isRecordingRef.current) syncAudioMix()
    }

    const handleParticipantDisconnected = (participant: { identity?: string }) => {
      if (isRecordingRef.current) syncAudioMix()
      if (participant?.identity && participant.identity === recordingHostId) {
        setIsRemoteRecording(false)
        setRecordingHostId(null)
        setRecordingHostName(null)
        if (!isRecordingRef.current) {
          stopDurationTimer()
          startedAtRef.current = null
          setDurationSeconds(0)
        }
      }
    }

    const handleDisconnected = () => {
      if (isRecordingRef.current) {
        void stopRecording()
      }
      setIsRemoteRecording(false)
      setRecordingHostId(null)
      setRecordingHostName(null)
    }

    if (room.state === ConnectionState.Connected) {
      sendSyncRequest()
    }

    room
      .on(RoomEvent.DataReceived, handleData as any)
      .on(RoomEvent.Connected, sendSyncRequest)
      .on(RoomEvent.Reconnected, sendSyncRequest)
      .on(RoomEvent.Disconnected, handleDisconnected)
      .on(RoomEvent.LocalTrackPublished, handleAudioSync)
      .on(RoomEvent.LocalTrackUnpublished, handleAudioSync)
      .on(RoomEvent.TrackSubscribed, handleAudioSync)
      .on(RoomEvent.TrackUnsubscribed, handleAudioSync)
      .on(RoomEvent.TrackMuted, handleAudioSync)
      .on(RoomEvent.TrackUnmuted, handleAudioSync)
      .on(RoomEvent.ParticipantConnected, handleAudioSync)
      .on(RoomEvent.ParticipantDisconnected, handleParticipantDisconnected as any)

    return () => {
      room
        .off(RoomEvent.DataReceived, handleData as any)
        .off(RoomEvent.Connected, sendSyncRequest)
        .off(RoomEvent.Reconnected, sendSyncRequest)
        .off(RoomEvent.Disconnected, handleDisconnected)
        .off(RoomEvent.LocalTrackPublished, handleAudioSync)
        .off(RoomEvent.LocalTrackUnpublished, handleAudioSync)
        .off(RoomEvent.TrackSubscribed, handleAudioSync)
        .off(RoomEvent.TrackUnsubscribed, handleAudioSync)
        .off(RoomEvent.TrackMuted, handleAudioSync)
        .off(RoomEvent.TrackUnmuted, handleAudioSync)
        .off(RoomEvent.ParticipantConnected, handleAudioSync)
        .off(RoomEvent.ParticipantDisconnected, handleParticipantDisconnected as any)
    }
  }, [
    enabled,
    hostId,
    inWaitingRoom,
    publishPacket,
    recordingHostId,
    room,
    startDurationTimer,
    stopDurationTimer,
    stopRecording,
    syncAudioMix,
  ])

  // Clean up timers & object URL on unmount
  useEffect(() => {
    return () => {
      stopDurationTimer()
      if (isRecordingRef.current) {
        cleanupMediaPipeline()
      }
      if (lastDownloadUrlRef.current) {
        try {
          URL.revokeObjectURL(lastDownloadUrlRef.current)
        } catch {
          // ignore
        }
        lastDownloadUrlRef.current = null
      }
    }
  }, [cleanupMediaPipeline, stopDurationTimer])

  return {
    isRecording,
    isRemoteRecording,
    recordingHostName,
    isSupported,
    durationSeconds,
    error,
    lastRecording,
    startRecording,
    stopRecording,
    toggleRecording,
    clearLastRecording,
  }
}
