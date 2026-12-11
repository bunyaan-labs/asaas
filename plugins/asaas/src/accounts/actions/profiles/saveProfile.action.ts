'use server'

import { headers } from 'next/headers'
import { getPayload } from 'payload'
import { getRoleChecks } from '../../../auth/roleChecks'
import { enforceActionTwoFactorSetup } from '../../../auth/endpoints/resolveRequestUser'
import type { Profile } from '../../../payload-types'

async function getResolvedPayload() {
  const configModule = await import('@payload-config')
  const config = configModule.default || configModule
  return getPayload({ config })
}

type SaveProfileInput = {
  avatar?: string
  bio?: string
  city?: string
  country?: string
  dateOfBirth?: string
  displayName?: string
  fullName?: string
  gender?: string
  occupation?: string
  phone?: string
}

type SaveProfileResult =
  | { success: true; message: string; profile: Profile }
  | { success: false; message: string }

type ProfileGender = Profile['gender']

const normalizeOptionalValue = (value?: string) => {
  const normalized = value?.trim()
  return normalized ? normalized : undefined
}

const normalizeGender = (value?: string): ProfileGender | undefined => {
  if (
    value === 'male' ||
    value === 'female' ||
    value === 'non-binary' ||
    value === 'prefer-not-to-say'
  ) {
    return value
  }

  return undefined
}

export const saveProfile = async (input: SaveProfileInput): Promise<SaveProfileResult> => {
  const payload = await getResolvedPayload()
  const requestHeaders = await headers()
  const { user } = await payload.auth({ headers: requestHeaders })

  if (!user?.id) {
    return { success: false, message: 'You must be signed in to manage a profile.' }
  }

  const twoFactorGateCheck = await enforceActionTwoFactorSetup(payload, requestHeaders)
  if (twoFactorGateCheck.blocked) {
    return { success: false, message: twoFactorGateCheck.error }
  }

  const profileData: Omit<Profile, 'id' | 'createdAt' | 'updatedAt'> = {
    avatar: input.avatar || undefined,
    bio: normalizeOptionalValue(input.bio),
    city: normalizeOptionalValue(input.city),
    country: normalizeOptionalValue(input.country),
    dateOfBirth: normalizeOptionalValue(input.dateOfBirth),
    displayName: normalizeOptionalValue(input.displayName),
    fullName: normalizeOptionalValue(input.fullName),
    gender: normalizeGender(input.gender),
    occupation: normalizeOptionalValue(input.occupation),
    user: user.id,
    phone: normalizeOptionalValue(input.phone),
  }

  const profileResult = await payload.find({
    collection: 'profiles',
    depth: 1,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    where: {
      user: {
        equals: user.id,
      },
    },
  })

  const existingProfile = profileResult.docs[0]

  if (existingProfile) {
    const existingProfileUserId =
      typeof existingProfile.user === 'string' ? existingProfile.user : existingProfile.user?.id

    if (existingProfileUserId !== user.id && !getRoleChecks().isAdmin(user)) {
      return { success: false, message: 'You are not allowed to update this profile.' }
    }

    const updatedProfile = (await payload.update({
      collection: 'profiles',
      id: existingProfile.id,
      data: profileData,
      overrideAccess: true,
    })) as unknown as Profile

    return { success: true, message: 'Profile updated successfully.', profile: updatedProfile }
  }

  const createdProfile = (await payload.create({
    collection: 'profiles',
    data: profileData,
    overrideAccess: true,
  })) as unknown as Profile

  return { success: true, message: 'Profile created successfully.', profile: createdProfile }
}
