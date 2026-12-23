'use server'
import { startRoomCompositeRecording, stopEgress } from '../services/egress.service'

export async function startRecordingAction(roomSlug: string) {
  return startRoomCompositeRecording({ roomSlug })
}

export async function stopRecordingAction(egressId: string) {
  await stopEgress(egressId)
  return { stopped: true }
}
