import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { defaultIsAdmin } from '@bunyaan/asaas/auth'
import { resolveRuntimeLiveKitConfig } from '@bunyaan/payload-livekit'
import {
  authorizeRoomJoin,
  extractRelationId,
  generateToken,
  markLiveRoomAsLiveIfScheduled,
} from '@bunyaan/payload-livekit/server'
import { getLiveKitConnectionStatus } from '@/lib/getLiveKitConnectionStatus'
import { RoomClientView, type InitialJoinedSession } from './RoomClientView'

export const dynamic = 'force-dynamic'

interface RoomPageProps {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ mode?: string }>
}

export default async function RoomPage({ params, searchParams }: RoomPageProps) {
  const { slug } = await params
  const { mode } = await searchParams
  const decodedSlug = decodeURIComponent(slug)

  const payload = await getPayload({ config: configPromise })
  const requestHeaders = await headers()

  const [authResult, roomRes, connection] = await Promise.all([
    payload.auth({ headers: requestHeaders }),
    payload.find({
      collection: 'live-rooms' as any,
      where: { slug: { equals: decodedSlug } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
      context: { internalLiveKitRead: true },
    }),
    getLiveKitConnectionStatus(payload),
  ])

  const room = roomRes.docs[0] as any
  if (!room) {
    notFound()
  }

  const title =
    typeof room.title === 'string'
      ? room.title
      : room.title?.en || room.title?.ar || decodedSlug

  const user = authResult.user as { id?: string | number; name?: string; email?: string; role?: string } | null
  const hostId = extractRelationId(room.host)
  const canEndRoom = Boolean(
    user && (defaultIsAdmin(user as any) || (hostId && hostId === String(user.id))),
  )
  let status = (room.status || 'scheduled') as 'scheduled' | 'live' | 'ended' | 'cancelled'

  // Auto-join room hosts and admins immediately without a pre-join screen
  let initialJoined: InitialJoinedSession | undefined
  if (
    canEndRoom &&
    user &&
    status !== 'ended' &&
    status !== 'cancelled' &&
    connection.configured &&
    room.livekitRoomName
  ) {
    try {
      const livekitConfig = await resolveRuntimeLiveKitConfig(payload)
      const authz = await authorizeRoomJoin({
        payload,
        user: user as any,
        room,
        config: livekitConfig,
      })
      if (authz.ok) {
        const tokenRes = await generateToken({
          roomSlug: room.livekitRoomName as string,
          participantName: user.name || user.email || 'Host',
          participantIdentity: authz.participantIdentity,
          role: authz.role,
          metadata: { role: authz.role },
          configOverride: livekitConfig,
          restrictedToWaitingRoom: authz.inWaitingRoom,
        })
        if (tokenRes.token && tokenRes.serverUrl) {
          if (status === 'scheduled') {
            await markLiveRoomAsLiveIfScheduled({ payload, room })
            status = 'live'
          }
          initialJoined = {
            token: tokenRes.token,
            serverUrl: tokenRes.serverUrl,
            role: authz.role,
            inWaitingRoom: authz.inWaitingRoom,
          }
        }
      }
    } catch {
      // Fall back to pre-join screen if server-side token minting fails
    }
  }

  return (
    <RoomClientView
      slug={room.slug}
      title={title}
      roomType={room.roomType || 'conference'}
      status={status}
      scheduledStart={typeof room.scheduledStart === 'string' ? room.scheduledStart : undefined}
      access={room.access || 'public'}
      mode={mode}
      enableChat={room.settings?.enableChat ?? true}
      enableScreenShare={room.settings?.enableScreenShare ?? true}
      enableWaitingRoom={Boolean(room.settings?.enableWaitingRoom)}
      hasPassword={typeof room.password === 'string' && room.password.length > 0}
      hasCredentials={connection.configured}
      serverUrl={connection.serverUrl}
      isSignedIn={Boolean(user)}
      canEndRoom={canEndRoom}
      hostId={hostId ?? undefined}
      defaultDisplayName={user?.name || user?.email || ''}
      initialJoined={initialJoined}
    />
  )
}
