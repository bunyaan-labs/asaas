import type { Payload } from 'payload'

/**
 * Sample conference rooms seeded by `pnpm --filter @asaas/livekit-demo seed --pages`.
 * Demonstrates both an open public conference and a lobby/waiting-room conference.
 */
const SAMPLE_ROOMS = [
  {
    slug: 'team-standup',
    title: 'Team Standup Conference',
    roomType: 'conference',
    status: 'scheduled',
    access: 'public',
    settings: {
      maxParticipants: 25,
      isRecordingEnabled: false,
      enableChat: true,
      enableScreenShare: true,
      muteOnEntry: false,
      enableWaitingRoom: false,
      autoEndIdleMinutes: 15,
    },
  },
  {
    slug: 'waiting-room-demo',
    title: 'Client Consultation (Waiting Room)',
    roomType: 'conference',
    status: 'scheduled',
    access: 'public',
    settings: {
      maxParticipants: 10,
      isRecordingEnabled: false,
      enableChat: true,
      enableScreenShare: true,
      muteOnEntry: false,
      enableWaitingRoom: true,
      autoEndIdleMinutes: 15,
    },
  },
] as const

export async function seedLivekitDemo(
  payload: Payload,
  options: { override?: boolean } = {},
): Promise<void> {
  const existingUsers = await payload.find({
    collection: 'users',
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const hostUser = existingUsers.docs[0]
  if (!hostUser) {
    console.warn(
      '[seedLivekitDemo] No users found yet. Create an admin user first (or run with --all), then re-run seed.',
    )
    return
  }

  let primaryRoomId: string | number | undefined

  for (const spec of SAMPLE_ROOMS) {
    const existing = await payload.find({
      collection: 'live-rooms' as any,
      where: { slug: { equals: spec.slug } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })

    if (existing.docs[0]) {
      primaryRoomId ??= existing.docs[0].id
      if (!options.override) continue
      const updated = await payload.update({
        collection: 'live-rooms' as any,
        id: existing.docs[0].id,
        data: {
          title: spec.title,
          roomType: spec.roomType,
          status: spec.status,
          access: spec.access,
          host: hostUser.id,
          settings: spec.settings,
        } as any,
        locale: 'en',
        overrideAccess: true,
      })
      primaryRoomId = updated.id
    } else {
      const created = await payload.create({
        collection: 'live-rooms' as any,
        data: {
          title: spec.title,
          slug: spec.slug,
          roomType: spec.roomType,
          status: spec.status,
          access: spec.access,
          host: hostUser.id,
          settings: spec.settings,
        } as any,
        locale: 'en',
        overrideAccess: true,
      })
      primaryRoomId ??= created.id
    }
  }

  if (!primaryRoomId) return

  const existingPage = await payload.find({
    collection: 'pages',
    where: { slug: { equals: 'live-showcase' } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })

  const pageData = {
    title: 'LiveKit CMS Block Showcase',
    slug: 'live-showcase',
    _status: 'published',
    publishedAt: new Date().toISOString(),
    layout: [
      {
        blockType: 'liveRoomBlock',
        room: primaryRoomId,
        displayMode: 'inline',
        height: 600,
        enableChat: true,
        enableReactions: true,
      },
    ],
  }

  if (existingPage.docs[0]) {
    if (options.override) {
      await payload.update({
        collection: 'pages',
        id: existingPage.docs[0].id,
        data: pageData as any,
        locale: 'en',
        overrideAccess: true,
      })
    }
  } else {
    await payload.create({
      collection: 'pages',
      data: pageData as any,
      locale: 'en',
      overrideAccess: true,
    })
  }
}
