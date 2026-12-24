import { headers } from 'next/headers'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { CallsClientView, type CallableUser } from './CallsClientView'

export const dynamic = 'force-dynamic'

export default async function CallsPage() {
  let users: CallableUser[] = []
  let isSignedIn = false

  try {
    const payload = await getPayload({ config: configPromise })
    const requestHeaders = await headers()
    const authResult = await payload.auth({ headers: requestHeaders })

    if (authResult.user) {
      isSignedIn = true
      const res = await payload.find({
        collection: 'users',
        where: { id: { not_equals: authResult.user.id } },
        limit: 20,
        depth: 0,
        overrideAccess: true,
      })
      users = res.docs.map((u: any) => ({
        id: String(u.id),
        name: u.name || u.email || 'User',
        email: u.email || '',
      }))
    }
  } catch {
    // Render gracefully if DB is unavailable
  }

  const hasCredentials = Boolean(
    process.env.LIVEKIT_URL && process.env.LIVEKIT_API_KEY && process.env.LIVEKIT_API_SECRET,
  )

  return (
    <CallsClientView
      users={users}
      isSignedIn={isSignedIn}
      hasCredentials={hasCredentials}
    />
  )
}
