'use server'

import type { Profile } from '../../../payload-types'
import { getPayload } from 'payload'
import { headers as getHeaders } from 'next/headers'
import { getRoleChecks } from '../../../auth/roleChecks'

async function getResolvedPayload() {
  const configModule = await import('@payload-config')
  const config = configModule.default || configModule
  return getPayload({ config })
}

export const getProfileByUserId = async (userId: string): Promise<Profile | null> => {
  if (!userId) {
    return null
  }

  const payload = await getResolvedPayload()
  const headersList = await getHeaders()
  const { user } = await payload.auth({ headers: headersList })

  const isOwner = user && String(user.id) === String(userId)
  const isAdmin = !!user && getRoleChecks().isAdmin(user)

  const result = await payload.find({
    collection: 'profiles',
    depth: 1,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    where: {
      user: {
        equals: userId,
      },
    },
  })

  const profile = (result.docs[0] as Profile | undefined) || null
  if (!profile) return null

  // If requester is owner or admin, return full profile with all private fields
  if (isOwner || isAdmin) {
    return profile
  }

  // Otherwise, return sanitized public profile (masking private PII)
  return {
    ...profile,
    phone: null as any,
    dateOfBirth: null as any,
    gender: null as any,
    occupation: null as any,
  }
}
