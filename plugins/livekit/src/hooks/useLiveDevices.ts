'use client'
import { useState, useEffect, useCallback } from 'react'
import { Room } from 'livekit-client'

export interface MediaDevice {
  deviceId: string
  label: string
  kind: MediaDeviceKind
}

export interface UseLiveDevicesReturn {
  microphones: MediaDevice[]
  cameras: MediaDevice[]
  speakers: MediaDevice[]
  activeMicrophoneId: string | null
  activeCameraId: string | null
  activeSpeakerId: string | null
  setMicrophone: (deviceId: string) => Promise<void>
  setCamera: (deviceId: string) => Promise<void>
  setSpeaker: (deviceId: string) => Promise<void>
  refresh: () => Promise<void>
}

export function useLiveDevices(room?: Room | null): UseLiveDevicesReturn {
  const [microphones, setMicrophones] = useState<MediaDevice[]>([])
  const [cameras, setCameras] = useState<MediaDevice[]>([])
  const [speakers, setSpeakers] = useState<MediaDevice[]>([])
  const [activeMicrophoneId, setActiveMicrophoneId] = useState<string | null>(null)
  const [activeCameraId, setActiveCameraId] = useState<string | null>(null)
  const [activeSpeakerId, setActiveSpeakerId] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices) return
    try {
      const devices = await navigator.mediaDevices.enumerateDevices()
      const mics = devices
        .filter((d) => d.kind === 'audioinput')
        .map((d) => ({ deviceId: d.deviceId, label: d.label || `Mic ${d.deviceId.slice(0, 4)}`, kind: d.kind }))
      const cams = devices
        .filter((d) => d.kind === 'videoinput')
        .map((d) => ({ deviceId: d.deviceId, label: d.label || `Camera ${d.deviceId.slice(0, 4)}`, kind: d.kind }))
      const spks = devices
        .filter((d) => d.kind === 'audiooutput')
        .map((d) => ({ deviceId: d.deviceId, label: d.label || `Speaker ${d.deviceId.slice(0, 4)}`, kind: d.kind }))
      setMicrophones(mics)
      setCameras(cams)
      setSpeakers(spks)

      const getActive = room?.getActiveDevice?.bind(room)
      const activeMic = getActive?.('audioinput') || mics[0]?.deviceId || null
      const activeCam = getActive?.('videoinput') || cams[0]?.deviceId || null
      const activeSpk = getActive?.('audiooutput') || spks[0]?.deviceId || null
      setActiveMicrophoneId((prev) => prev || activeMic)
      setActiveCameraId((prev) => prev || activeCam)
      setActiveSpeakerId((prev) => prev || activeSpk)
    } catch { /* permissions not granted */ }
  }, [room])

  useEffect(() => {
    void refresh()
    navigator.mediaDevices?.addEventListener?.('devicechange', refresh)
    return () => navigator.mediaDevices?.removeEventListener?.('devicechange', refresh)
  }, [refresh])

  const setMicrophone = useCallback(async (deviceId: string) => {
    setActiveMicrophoneId(deviceId)
    if (room?.localParticipant) {
      try {
        await room.switchActiveDevice('audioinput', deviceId)
      } catch {
        // Ignore transient device switch failures
      }
    }
  }, [room])

  const setCamera = useCallback(async (deviceId: string) => {
    setActiveCameraId(deviceId)
    if (room?.localParticipant) {
      try {
        await room.switchActiveDevice('videoinput', deviceId)
      } catch {
        // Ignore transient device switch failures
      }
    }
  }, [room])

  const setSpeaker = useCallback(async (deviceId: string) => {
    setActiveSpeakerId(deviceId)
    if (room?.localParticipant) {
      try {
        await room.switchActiveDevice('audiooutput', deviceId)
      } catch {
        // Ignore transient device switch failures
      }
    }
  }, [room])

  return { microphones, cameras, speakers, activeMicrophoneId, activeCameraId, activeSpeakerId, setMicrophone, setCamera, setSpeaker, refresh }
}
