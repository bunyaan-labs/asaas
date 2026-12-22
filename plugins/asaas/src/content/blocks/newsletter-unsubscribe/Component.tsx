import React from 'react'
import { AsaasUnsubscribePage } from '@bunyaan/payload-marketing'
import { getRequestLocale } from '@/core'
import { getPageUrls } from '@/core/services/pageUrls.service'
import { appSettingsCache } from '@/essentials/actions/getAppSettings'
import { NewsletterUnsubscribeClient } from './NewsletterUnsubscribeClient'

export interface NewsletterUnsubscribeBlockProps {
  id?: string
  pageId?: string
  blockType?: 'newsletterUnsubscribe'
  title?: string | null
  subtitle?: string | null
  manageNotificationsLabel?: string | null
  contactSupportLabel?: string | null
  locale?: string
  searchParams?: Record<string, string | string[] | undefined>
}

function firstParam(val: string | string[] | undefined): string | undefined {
  if (typeof val === 'string') return val
  if (Array.isArray(val) && typeof val[0] === 'string') return val[0]
  return undefined
}

export const NewsletterUnsubscribeBlock: React.FC<NewsletterUnsubscribeBlockProps> = async (
  props,
) => {
  const q = firstParam(props.searchParams?.q)
  const email = firstParam(props.searchParams?.email)
  const newsletterId = firstParam(props.searchParams?.newsletterId)

  // If query token/parameters are present in the URL (including partial links),
  // delegate to @bunyaan/payload-marketing for cryptographic token verification and category updates.
  if (q || email || newsletterId) {
    return <AsaasUnsubscribePage searchParams={Promise.resolve({ q, email, newsletterId })} />
  }

  // Resolve URLs on server side
  const pageUrls = await getPageUrls()
  const settings = await appSettingsCache().catch(() => null)
  const contactHref = `/${settings?.contactSlug || 'contact'}`

  return (
    <NewsletterUnsubscribeClient
      id={props.id}
      pageId={props.pageId}
      title={props.title}
      subtitle={props.subtitle}
      manageNotificationsLabel={props.manageNotificationsLabel}
      contactSupportLabel={props.contactSupportLabel}
      accountNotificationsUrl={pageUrls.accountNotifications}
      contactUrl={contactHref}
      homeUrl={pageUrls.home}
    />
  )
}

export default NewsletterUnsubscribeBlock
