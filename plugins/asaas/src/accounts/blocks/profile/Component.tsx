'use client'

import React, { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import UserProfile from '@/accounts/components/UserProfile'
import { useSession } from '@/auth/client'

export interface ProfileBlockProps {
  id?: string
  blockType?: 'profile'
  showBadges?: boolean
  showActivity?: boolean
}

function ProfileBlockInner(_props: ProfileBlockProps) {
  const { data: session } = useSession()
  const searchParams = useSearchParams()
  const queryUserId = searchParams.get('userId')
  const userId = queryUserId || (session?.user?.id ? String(session.user.id) : '')

  if (!userId) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <p className="text-muted-foreground">Please log in to view your profile.</p>
      </div>
    )
  }

  return <UserProfile profileUserId={userId} />
}

export const ProfileBlock: React.FC<ProfileBlockProps> = (props) => {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[40vh] items-center justify-center">
          <div className="text-muted-foreground text-sm font-medium animate-pulse">
            Loading profile…
          </div>
        </div>
      }
    >
      <ProfileBlockInner {...props} />
    </Suspense>
  )
}

export default ProfileBlock
