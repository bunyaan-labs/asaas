import React from 'react'
import { headers } from 'next/headers'
import { getPayload } from 'payload'
import config from '@payload-config'
import { getServerSession } from '@delmaredigital/payload-better-auth'
import { appSettingsCache } from '@/essentials/actions/getAppSettings'
import { getPageUrl } from '@/core/services/pageUrls.service'
import { UserDashboard } from '@/accounts/components/account/UserDashboard.client'

export interface UserDashboardBlockProps {
  id?: string
  blockType?: 'userDashboard'
  enableEcommerce?: boolean
  enableBookings?: boolean
  showSecurity?: boolean
  securityLink?: any
}

export const UserDashboardBlock: React.FC<UserDashboardBlockProps> = async (props) => {
  const {
    enableEcommerce: blockEnableEcommerce,
    enableBookings: blockEnableBookings,
    showSecurity,
    securityLink,
  } = props

  const payload = await getPayload({ config })
  const headersList = await headers()
  const session = await getServerSession(payload, headersList)
  const signInUrl = await getPageUrl('signIn')

  if (!session?.user) {
    return (
      <div className="container py-16 text-center">
        <p>
          Please{' '}
          <a href={signInUrl} className="text-primary underline">
            sign in
          </a>{' '}
          to access your account dashboard.
        </p>
      </div>
    )
  }

  const settings = await appSettingsCache()
  const settingsEnableEcommerce = settings?.enableEcommerce !== false
  const settingsEnableBookings = settingsEnableEcommerce && settings?.enableBookings !== false

  const enableEcommerce = blockEnableEcommerce ?? settingsEnableEcommerce
  const enableBookings = blockEnableBookings ?? settingsEnableBookings

  return (
    <UserDashboard
      enableBookings={enableBookings}
      enableEcommerce={enableEcommerce}
      showSecurity={showSecurity}
      securityLink={securityLink}
    />
  )
}

export default UserDashboardBlock
