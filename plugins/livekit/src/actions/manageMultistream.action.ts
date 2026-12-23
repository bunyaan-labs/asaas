'use server'
import { startMultistreamEgress, stopEgress } from '../services/egress.service'
import type { SimulcastPlatform } from '../types'

export async function startMultistreamAction(options: {
  roomSlug: string
  destinations: Array<{ platform: SimulcastPlatform; rtmpUrl: string; streamKey: string }>
}) {
  return startMultistreamEgress(options)
}

export async function stopMultistreamAction(egressId: string) {
  await stopEgress(egressId)
  return { stopped: true }
}
