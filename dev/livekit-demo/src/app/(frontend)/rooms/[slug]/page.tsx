import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { RoomClientView } from './RoomClientView'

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
  const res = await payload.find({
    collection: 'live-rooms' as any,
    where: { slug: { equals: decodedSlug } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })

  const room = res.docs[0] as any
  if (!room) {
    notFound()
  }

  const title =
    typeof room.title === 'string'
      ? room.title
      : room.title?.en || room.title?.ar || decodedSlug

  const hasCredentials = Boolean(
    process.env.LIVEKIT_URL && process.env.LIVEKIT_API_KEY && process.env.LIVEKIT_API_SECRET,
  )

  return (
    <RoomClientView
      slug={room.slug}
      title={title}
      roomType={room.roomType || 'conference'}
      mode={mode}
      enableChat={room.settings?.enableChat ?? true}
      enableScreenShare={room.settings?.enableScreenShare ?? true}
      hasCredentials={hasCredentials}
    />
  )
}
