import React from 'react'
import { headers } from 'next/headers'
import { getPayload } from 'payload'
import config from '@payload-config'
import { getServerSession } from '@delmaredigital/payload-better-auth'
import { UserNotificationsClient } from '@/accounts/components/account/UserNotifications.client'
import { getPageUrl } from '@/core/services/pageUrls.service'
import { getRequestLocale } from '@/core'
import { accountBlockLocales } from '../locales'

export interface NotificationsListBlockProps {
  id?: string
  blockType?: 'notificationsList'
}

export const NotificationsListBlock: React.FC<NotificationsListBlockProps> = async () => {
  const payload = await getPayload({ config })
  const headersList = await headers()
  const session = await getServerSession(payload, headersList)
  const signInUrl = await getPageUrl('signIn')
  const locale = await getRequestLocale()
  const loc = (locale === 'ar' ? 'ar' : 'en') as 'en' | 'ar'

  if (!session?.user) {
    return (
      <div className="container py-16 text-center">
        <p>
          {accountBlockLocales.signInRequired[loc]}{' '}
          <a href={signInUrl} className="text-primary underline">
            {accountBlockLocales.signInLink[loc]}
          </a>{' '}
          {accountBlockLocales.toViewNotifications[loc]}
        </p>
      </div>
    )
  }

  return <UserNotificationsClient userId={String(session.user.id)} />
}

export default NotificationsListBlock
