'use client'
import { useState, useCallback } from 'react'
import type { EgressStatus, SimulcastPlatform } from '../types'
import { useLiveKitClient } from '../components/primitives/LiveKitClientProvider'
import type { LiveKitApiClient } from '../sdk/client'

export interface ActiveEgress {
  egressId: string
  type: 'recording' | 'multistream'
  status: EgressStatus
  startedAt: number
  destinations?: string[]
}

export interface UseLiveEgressReturn {
  isRecording: boolean
  isMultistreaming: boolean
  activeEgresses: ActiveEgress[]
  startRecording: (roomSlug: string) => Promise<void>
  stopRecording: () => Promise<void>
  startMultistream: (roomSlug: string, destinations: Array<{ platform: SimulcastPlatform; rtmpUrl: string; streamKey: string }>) => Promise<void>
  stopMultistream: () => Promise<void>
  error: string | null
}

export function useLiveEgress(clientOverride?: LiveKitApiClient): UseLiveEgressReturn {
  const client = useLiveKitClient(clientOverride)
  const [activeEgresses, setActiveEgresses] = useState<ActiveEgress[]>([])
  const [error, setError] = useState<string | null>(null)

  const isRecording = activeEgresses.some((e) => e.type === 'recording' && e.status === 'active')
  const isMultistreaming = activeEgresses.some((e) => e.type === 'multistream' && e.status === 'active')

  const startRecording = useCallback(async (roomSlug: string) => {
    setError(null)
    try {
      const data = await client.startRecording({ roomSlug })
      setActiveEgresses((prev) => [...prev, { egressId: data.egressId, type: 'recording', status: 'starting', startedAt: Date.now() }])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Recording failed to start')
    }
  }, [client])

  const stopRecording = useCallback(async () => {
    const egress = activeEgresses.find((e) => e.type === 'recording')
    if (!egress) return
    try {
      await client.stopEgress(egress.egressId)
      setActiveEgresses((prev) => prev.filter((e) => e.egressId !== egress.egressId))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to stop recording')
    }
  }, [activeEgresses, client])

  const startMultistream = useCallback(
    async (roomSlug: string, destinations: Array<{ platform: SimulcastPlatform; rtmpUrl: string; streamKey: string }>) => {
      setError(null)
      try {
        const data = await client.startMultistream({ roomSlug, destinations })
        setActiveEgresses((prev) => [...prev, { egressId: data.egressId, type: 'multistream', status: 'starting', startedAt: Date.now(), destinations: destinations.map((d) => d.platform) }])
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Multistream failed to start')
      }
    },
    [client],
  )

  const stopMultistream = useCallback(async () => {
    const egress = activeEgresses.find((e) => e.type === 'multistream')
    if (!egress) return
    try {
      await client.stopEgress(egress.egressId)
      setActiveEgresses((prev) => prev.filter((e) => e.egressId !== egress.egressId))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to stop multistream')
    }
  }, [activeEgresses, client])

  return { isRecording, isMultistreaming, activeEgresses, startRecording, stopRecording, startMultistream, stopMultistream, error }
}
