'use server'
import { writeLiveAuditLog } from '../services/audit.service'
import {
  extractRelationId,
  isRoomHostOrAdmin,
  resolveRoomBySlugOrName,
} from '../services/authz.service'
import { startRoomCompositeRecording, stopEgress } from '../services/egress.service'
import { getAuthenticatedActionContext } from './_actionAuth'

export async function startRecordingAction(roomSlug: string) {
  const { payload, user, config, ipAddress, userAgent } = await getAuthenticatedActionContext()
  if (!user) throw new Error('Unauthorized')

  const room = await resolveRoomBySlugOrName(payload, roomSlug)
  if (!room) throw new Error(`Room not found: ${roomSlug}`)
  if (!isRoomHostOrAdmin(user, room, config)) {
    throw new Error('Forbidden: only the room host or an admin can start recording.')
  }
  if (!room.livekitRoomName) throw new Error('Room is not provisioned yet.')

  const result = await startRoomCompositeRecording({
    roomSlug: room.livekitRoomName as string,
    payload,
  })

  await payload.create({
    collection: 'live-recordings' as any,
    overrideAccess: true,
    data: {
      room: room.id,
      egressId: result.egressId,
      status: 'starting',
      recordedAt: new Date().toISOString(),
    } as any,
  })

  await writeLiveAuditLog({
    payload,
    eventType: 'recording_started',
    roomId: room.id as string | number,
    userId: user.id,
    ipAddress,
    userAgent,
    metadata: { egressId: result.egressId },
  })

  return result
}

export async function stopRecordingAction(egressId: string) {
  const { payload, user, config, ipAddress, userAgent } = await getAuthenticatedActionContext()
  if (!user) throw new Error('Unauthorized')

  const recordings = await payload.find({
    collection: 'live-recordings' as any,
    where: { egressId: { equals: egressId } },
    limit: 1,
    depth: 1,
    overrideAccess: true,
  })
  const recording = recordings.docs[0] as any
  const roomDoc = recording && typeof recording.room === 'object' ? recording.room : null
  const roomId = extractRelationId(recording?.room)

  let allowed = config.isAdmin(user)
  if (!allowed && roomDoc) {
    allowed = isRoomHostOrAdmin(user, roomDoc, config)
  } else if (!allowed && roomId) {
    const fetchedRoom = await payload.findByID({
      collection: 'live-rooms' as any,
      id: roomId,
      depth: 0,
      overrideAccess: true,
    })
    allowed = isRoomHostOrAdmin(user, fetchedRoom as any, config)
  }
  if (!allowed) {
    throw new Error('Forbidden: only the room host or an admin can stop recording.')
  }

  await stopEgress(egressId, payload)
  await writeLiveAuditLog({
    payload,
    eventType: 'recording_stopped',
    roomId: roomId ?? undefined,
    userId: user.id,
    ipAddress,
    userAgent,
    metadata: { egressId },
  })
  return { stopped: true }
}
