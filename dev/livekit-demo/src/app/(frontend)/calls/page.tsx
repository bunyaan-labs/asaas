import { headers } from 'next/headers'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { getLiveKitConnectionStatus } from '@/lib/getLiveKitConnectionStatus'
import { CallsClientView, type CallableUser } from './CallsClientView'

export const dynamic = 'force-dynamic'

export default async function CallsPage() {
  let users: CallableUser[] = []
  let isSignedIn = false
  let hasCredentials = false

  try {
    const payload = await getPayload({ config: configPromise })
    const requestHeaders = await headers()
    const [authResult, connection] = await Promise.all([
      payload.auth({ headers: requestHeaders }),
      getLiveKitConnectionStatus(payload),
    ])
    hasCredentials = connection.configured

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

  return (
    <CallsClientView
      users={users}
      isSignedIn={isSignedIn}
      hasCredentials={hasCredentials}
    />
  )
}
