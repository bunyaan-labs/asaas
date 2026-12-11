import React from 'react'
import { headers } from 'next/headers'
import { getPayload } from 'payload'
import config from '@payload-config'
import { getServerSession } from '@delmaredigital/payload-better-auth'
import { FavouriteProductsClient } from '@/ecommerce/blocks/favourite-products/FavouriteProducts.client'
import { getPageUrl } from '@/core/services/pageUrls.service'
import { getRequestLocale } from '@/core'
import { accountBlockLocales } from '../locales'

export interface FavouritesListBlockProps {
  id?: string
  blockType?: 'favouritesList'
  layout?: 'grid' | 'list'
  columns?: '2' | '3' | '4'
}

export const FavouritesListBlock: React.FC<FavouritesListBlockProps> = async ({
  layout = 'grid',
  columns = '3',
}) => {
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
          {accountBlockLocales.toViewFavourites[loc]}
        </p>
      </div>
    )
  }

  return <FavouriteProductsClient layout={layout} columns={columns} />
}

export default FavouritesListBlock
