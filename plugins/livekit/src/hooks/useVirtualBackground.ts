'use client'
import { useState, useCallback, useEffect, useContext } from 'react'
import { LiveRoomContext } from '../components/primitives/LiveRoomProvider'

export type VirtualBackgroundMode = 'none' | 'blur' | 'image'

export interface VirtualBackgroundReturn {
  /**
   * Whether @livekit/track-processors is available in this environment.
   * Virtual backgrounds require WebAssembly + SharedArrayBuffer.
   */
  isSupported: boolean
  mode: VirtualBackgroundMode
  blurRadius: number
  backgroundImageUrl: string | null
  setBackgroundBlur: (radius?: number) => Promise<void>
  setBackgroundImage: (imageUrl: string) => Promise<void>
  disableBackground: () => Promise<void>
}

/**
 * Virtual background and blur hook.
 *
 * Uses @livekit/track-processors (TensorFlow.js / MediaPipe) for
 * client-side person segmentation. Runs entirely in the browser via WASM.
 *
 * Requirements:
 *   - Install @livekit/track-processors in the host application
 *   - Cross-Origin-Opener-Policy: same-origin header (required for SharedArrayBuffer)
 *   - Cross-Origin-Embedder-Policy: require-corp header
 */
export function useVirtualBackground(): VirtualBackgroundReturn {
  const ctx = useContext(LiveRoomContext)
  const room = ctx?.room ?? null

  const [isSupported, setIsSupported] = useState(false)
  const [mode, setMode] = useState<VirtualBackgroundMode>('none')
  const [blurRadius, setBlurRadius] = useState(10)
  const [backgroundImageUrl, setBackgroundImageUrl] = useState<string | null>(null)
  const [processorModule, setProcessorModule] = useState<unknown>(null)

  // Check availability
  useEffect(() => {
    const supported =
      typeof window !== 'undefined' &&
      typeof SharedArrayBuffer !== 'undefined' &&
      typeof WebAssembly !== 'undefined'
    setIsSupported(supported)

    if (supported) {
      // Dynamically import — optional dep in host app
      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
      // @ts-ignore — @livekit/track-processors is an optional peer dep
      import('@livekit/track-processors')
        .then((mod: unknown) => setProcessorModule(mod))
        .catch(() => setIsSupported(false))
    }
  }, [])

  const getLocalVideoTrack = useCallback(() => {
    if (!room?.localParticipant) return null
    const pub = Array.from(room.localParticipant.videoTrackPublications.values()).find(
      (p) => p.source === 'camera',
    )
    return pub?.videoTrack ?? null
  }, [room])

  const setBackgroundBlur = useCallback(
    async (radius = 10) => {
      if (!isSupported || !processorModule) return
      const track = getLocalVideoTrack()
      if (!track) return

      try {
        const { BackgroundBlur } = processorModule as {
          BackgroundBlur: (radius: number) => unknown
        }
        await (track as any).setProcessor(BackgroundBlur(radius))
        setMode('blur')
        setBlurRadius(radius)
      } catch (err) {
        console.error('[@bunyaan/payload-livekit] Background blur failed:', err)
      }
    },
    [isSupported, processorModule, getLocalVideoTrack],
  )

  const setBackgroundImage = useCallback(
    async (imageUrl: string) => {
      if (!isSupported || !processorModule) return
      const track = getLocalVideoTrack()
      if (!track) return

      try {
        const { VirtualBackground } = processorModule as {
          VirtualBackground: (imageUrl: string) => unknown
        }
        await (track as any).setProcessor(VirtualBackground(imageUrl))
        setMode('image')
        setBackgroundImageUrl(imageUrl)
      } catch (err) {
        console.error('[@bunyaan/payload-livekit] Virtual background failed:', err)
      }
    },
    [isSupported, processorModule, getLocalVideoTrack],
  )

  const disableBackground = useCallback(async () => {
    const track = getLocalVideoTrack()
    if (!track) return
    try {
      await (track as any).stopProcessor()
      setMode('none')
      setBackgroundImageUrl(null)
    } catch (err) {
      console.error('[@bunyaan/payload-livekit] Disabling background failed:', err)
    }
  }, [getLocalVideoTrack])

  return {
    isSupported,
    mode,
    blurRadius,
    backgroundImageUrl,
    setBackgroundBlur,
    setBackgroundImage,
    disableBackground,
  }
}
