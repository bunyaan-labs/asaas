'use client'

import React from 'react'
import { UserDashboard } from '@/accounts/components/account/UserDashboard.client'

export interface AccountBlockProps {
  id?: string
  blockType?: 'account'
  alternateBgColor?: boolean
  showOrders?: boolean
  ordersLink?: any
  showBookings?: boolean
  bookingsLink?: any
  showFavourites?: boolean
  favouritesLink?: any
  showProfile?: boolean
  profileLink?: any
  showAddresses?: boolean
  addressesLink?: any
  showReviews?: boolean
  reviewsLink?: any
  showOrderTracker?: boolean
  orderTrackerLink?: any
  showNotifications?: boolean
  notificationsLink?: any
  showSecurity?: boolean
  securityLink?: any
  showBookAppointment?: boolean
  bookAppointmentLink?: any
  showServices?: boolean
  servicesLink?: any
  showGamification?: boolean
  // Legacy fields preserved for backward compatibility
  showWishlist?: boolean
  wishlistLink?: any
  title?: string
  enableBookings?: boolean
  enableEcommerce?: boolean
  pageId?: string | number
  blockId?: string
  locale?: string
  className?: string
}

export const AccountBlock: React.FC<AccountBlockProps> = (props) => {
  return <UserDashboard {...props} />
}

export default AccountBlock
