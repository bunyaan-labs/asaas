import UnsubscribeView from './UnsubscribeView'
import {
  extractCategoryIds,
  fetchNewsletterCategories,
  verifyUnsubscribeToken,
} from '../../utils/newsletter'

export default async function AsaasUnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; email?: string; newsletterId?: string }>
}) {
  const { q, email, newsletterId } = await searchParams

  if (!q || !email || !newsletterId) {
    return <UnsubscribeView status="invalid_params" />
  }

  const trimmedEmail = email.trim()
  const normalizedEmail = trimmedEmail.toLowerCase()

  const { getPayload } = await import('payload')
  // @ts-ignore
  const config = await import('@payload-config').then((m) => m.default || m)
  const payload = await getPayload({ config })

  const subscribers = await payload.find({
    collection: 'subscribers',
    where: {
      or: [{ email: { equals: normalizedEmail } }, { email: { equals: trimmedEmail } }],
    },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })

  if (subscribers.docs.length === 0) {
    return <UnsubscribeView status="not_found" />
  }

  const subscriber = subscribers.docs[0] as any

  if (!verifyUnsubscribeToken(q, subscriber.id, subscriber.email, newsletterId)) {
    return <UnsubscribeView status="invalid_token" />
  }

  const availableCategories = await fetchNewsletterCategories(payload)

  // When no newsletter categories exist in the system, treat all subscribers as one unified list
  if (availableCategories.length === 0) {
    let hasError = false
    try {
      await payload.update({
        collection: 'subscribers',
        id: subscriber.id,
        data: {
          status: 'unsubscribed',
        },
        overrideAccess: true,
      })
    } catch {
      hasError = true
    }

    if (hasError) {
      return <UnsubscribeView status="error" />
    }

    return <UnsubscribeView status="success" />
  }

  // Categories exist: render dynamic category selection so user can choose what to unsubscribe from
  if (subscriber.status === 'unsubscribed') {
    return <UnsubscribeView status="already_unsubscribed" email={subscriber.email} />
  }

  let newsletterCategoryIds: string[] = []
  try {
    const newsletterDoc = (await payload.findByID({
      collection: 'newsletters',
      id: newsletterId,
      depth: 0,
      overrideAccess: true,
    })) as any
    newsletterCategoryIds = extractCategoryIds(newsletterDoc?.categories)
  } catch {
    // Newsletter may have been deleted; continue with available categories
  }

  const subscribedCategoryIds = extractCategoryIds(subscriber.categories)

  return (
    <UnsubscribeView
      status="select_categories"
      q={q}
      email={subscriber.email}
      newsletterId={newsletterId}
      availableCategories={availableCategories}
      subscribedCategoryIds={subscribedCategoryIds}
      newsletterCategoryIds={newsletterCategoryIds}
    />
  )
}
