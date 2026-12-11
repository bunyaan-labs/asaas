import React from 'react'
import { headers } from 'next/headers'
import { getPayload } from 'payload'
import config from '@payload-config'
import { getServerSession } from '@delmaredigital/payload-better-auth'
import { MyGiftCards } from '@/accounts/components/account/MyGiftCards.client'
import { getPageUrl } from '@/core/services/pageUrls.service'
import { getRequestLocale } from '@/core'
import { getActiveCurrencyFromPayload } from '@/core/utils/getActiveCurrency'
import { accountBlockLocales } from '../locales'

export interface GiftCardsListBlockProps {
  id?: string
  blockType?: 'giftCardsList'
  emptyStateTitle?: string
  emptyStateDescription?: string
}

export const GiftCardsListBlock: React.FC<GiftCardsListBlockProps> = async ({
  emptyStateTitle,
  emptyStateDescription,
}) => {
  const payload = await getPayload({ config })
  const headersList = await headers()
  const session = await getServerSession(payload, headersList)
  const signInUrl = await getPageUrl('signIn')
  const locale = await getRequestLocale()
  const loc = (locale === 'ar' ? 'ar' : 'en') as 'en' | 'ar'
  const currency = await getActiveCurrencyFromPayload(payload)

  if (!session?.user) {
    return (
      <div className="container py-16 text-center">
        <p>
          {accountBlockLocales.signInRequired[loc]}{' '}
          <a href={signInUrl} className="text-primary underline">
            {accountBlockLocales.signInLink[loc]}
          </a>{' '}
          {loc === 'ar' ? 'لعرض قسائم الهدايا الخاصة بك.' : 'to view your gift cards.'}
        </p>
      </div>
    )
  }

  return (
    <div className="container py-8">
      <MyGiftCards
        currency={currency}
        emptyStateTitle={emptyStateTitle}
        emptyStateDescription={emptyStateDescription}
      />
    </div>
  )
}

export default GiftCardsListBlock
