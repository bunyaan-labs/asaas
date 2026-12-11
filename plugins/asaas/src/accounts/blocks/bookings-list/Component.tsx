import React from 'react'
import { headers } from 'next/headers'
import { getPayload } from 'payload'
import config from '@payload-config'
import { getServerSession } from '@delmaredigital/payload-better-auth'
import {
  OrdersHistoryClient,
  type BookingOrder,
} from '@/accounts/components/account/OrdersHistory.client'
import { getPageUrl } from '@/core/services/pageUrls.service'
import { getRequestLocale } from '@/core'
import { resolveEffectiveReservationPaymentStatus } from '@/reservations/utils/servicePayment'
import { accountBlockLocales } from '../locales'

export interface BookingsListBlockProps {
  id?: string
  blockType?: 'bookingsList'
}

export const BookingsListBlock: React.FC<BookingsListBlockProps> = async () => {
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
          {accountBlockLocales.toViewBookings[loc]}
        </p>
      </div>
    )
  }

  const userId = session.user.id
  const userEmail = session.user.email

  let bookingOrders: BookingOrder[] = []
  try {
    const reservationsResult = await payload.find({
      collection: 'reservations' as any,
      where: {
        or: [
          { customer: { equals: userId } },
          ...(userEmail ? [{ 'guest.email': { equals: userEmail } }] : []),
        ],
      },
      depth: 3,
      limit: 100,
      sort: '-startTime',
      overrideAccess: true,
    })

    bookingOrders = (reservationsResult.docs || []).map((doc: any) => ({
      id: String(doc.id),
      status: doc.status || 'confirmed',
      paymentStatus: resolveEffectiveReservationPaymentStatus({
        paymentStatus: doc.paymentStatus,
        amountPaid: doc.amountPaid,
        remainingBalance: doc.remainingBalance,
      }),
      amountPaid: doc.amountPaid || null,
      remainingBalance: doc.remainingBalance || null,
      currency:
        doc.currency ||
        (typeof doc.order === 'object' ? doc.order?.currency : null) ||
        null,
      startTime: doc.startTime || new Date().toISOString(),
      endTime: doc.endTime || null,
      service: doc.service && typeof doc.service === 'object' ? doc.service : null,
      resource: doc.resource && typeof doc.resource === 'object' ? doc.resource : null,
      guest: doc.guest || null,
      customerNotes: doc.customerNotes || doc.notes || null,
      createdAt: doc.createdAt || null,
    }))
  } catch {
    bookingOrders = []
  }

  return (
    <OrdersHistoryClient
      ecommerceOrders={[]}
      bookingOrders={bookingOrders}
      enableBookings={true}
      enableEcommerce={false}
    />
  )
}

export default BookingsListBlock
