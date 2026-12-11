'use server'

import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
import { convertLexicalToHTML } from '@payloadcms/richtext-lexical/html'
import { sanitizeHtml, htmlEscape, sanitizePlainText } from '../../utils/sanitize'
import { getMarketingConfig } from '../../utils/config'
import { resolveServerUrl } from '../../utils/url'
import { extractCategoryIds, generateUnsubscribeToken } from '../../utils/newsletter'

export type SendNewsletterResult = {
  success: boolean
  message: string
  sentCount?: number
}

/**
 * Renders the newsletter HTML using the host's email template if configured,
 * or falls back to a minimal built-in template.
 *
 * Both `headline` (plain text) and `contentHtml` (rich text) are sanitized
 * before being interpolated to prevent XSS in email clients.
 */
async function renderNewsletterHtml(
  headline: string,
  contentHtml: string,
  serverUrl: string,
  readEmailTemplateFn?: ((args: any) => Promise<string | null | undefined>) | null,
): Promise<string> {
  // headline is plain text; escape it before placing it in HTML
  const safeHeadline = htmlEscape(headline)
  // contentHtml comes from Lexical but sanitize as defence-in-depth
  const safeContent = sanitizeHtml(contentHtml)

  try {
    if (readEmailTemplateFn) {
      const rendered = await readEmailTemplateFn({
        headline: safeHeadline,
        content: safeContent,
        unsubscribeUrlPlaceholder: '{{UNSUBSCRIBE_URL}}',
        cta: {
          url: serverUrl,
          buttonLabel: 'Visit Website',
        },
      })
      if (rendered) return rendered
    }
  } catch {
    // Fallback to built-in template
  }

  return `
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>${safeHeadline}</title>
      </head>
      <body style="font-family: sans-serif; padding: 20px; color: #333; max-width: 600px; margin: 0 auto;">
        <h2>${safeHeadline}</h2>
        <div>${safeContent}</div>
        <hr style="margin-top: 30px;" />
        <p style="font-size: 12px; color: #888;">
          <a href="{{UNSUBSCRIBE_URL}}">Unsubscribe</a> from this list.
        </p>
      </body>
    </html>
  `
}

/** Subscriber page size for paginated fetching. */
const BATCH_SIZE = 200

export const sendNewsletterToSubscribers = async (
  newsletterId: string,
  newsletterMessage?: SerializedEditorState,
  subject?: string,
): Promise<SendNewsletterResult> => {
  const { headers: getHeaders } = await import('next/headers')
  const { getPayload } = await import('payload')
  // @ts-ignore
  const config = await import('@payload-config').then((m) => m.default || m)
  const payload = await getPayload({ config })
  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  // Request-safe role checks from the active Payload config (avoids cross-tenant state leaks)
  const marketingConfig = getMarketingConfig(payload)
  const { roleChecks, readEmailTemplate, options } = marketingConfig
  if (!roleChecks.isAdmin(user as any) && !roleChecks.isEditor(user as any)) {
    return { success: false, message: 'Unauthorized' }
  }

  const normalizedNewsletterId =
    typeof newsletterId === 'string' || typeof newsletterId === 'number'
      ? String(newsletterId).trim()
      : ''
  if (!normalizedNewsletterId) {
    return { success: false, message: 'Newsletter ID is required.' }
  }

  try {
    const newsletterDoc = (await payload
      .findByID({
        collection: 'newsletters',
        id: normalizedNewsletterId,
        depth: 0,
        overrideAccess: true,
      })
      .catch(() => null)) as any

    if (!newsletterDoc) {
      return { success: false, message: 'Newsletter not found.' }
    }

    const effectiveMessage = newsletterMessage || newsletterDoc.message
    if (!effectiveMessage) {
      return { success: false, message: 'Newsletter content is required.' }
    }

    const categoriesEnabled = options.enableCategories !== false
    const newsletterCategoryIds = categoriesEnabled
      ? extractCategoryIds(newsletterDoc.categories)
      : []

    const whereClause: any =
      newsletterCategoryIds.length > 0
        ? {
            and: [
              { status: { equals: 'active' } },
              { categories: { in: newsletterCategoryIds } },
            ],
          }
        : {
            status: { equals: 'active' },
          }

    // Strip HTML and CR/LF from email subject to prevent email header injection
    const rawHeadline =
      (typeof subject === 'string' && subject.trim()) ||
      (typeof newsletterDoc.title === 'string' && newsletterDoc.title.trim()) ||
      'News Update'
    const headline =
      sanitizePlainText(rawHeadline)
        .replace(/[\r\n]+/g, ' ')
        .trim() || 'News Update'

    const serverUrl = resolveServerUrl(headers)
    const rawUnsubPath =
      typeof options.unsubscribePath === 'string' && options.unsubscribePath.trim()
        ? options.unsubscribePath.trim()
        : '/newsletter/unsubscribe'
    // Strip all leading/trailing slashes first so protocol-relative paths like //evil.com cannot pass through
    const strippedUnsubPath = rawUnsubPath.replace(/^\/+|\/+$/g, '')
    const cleanUnsubPath = strippedUnsubPath
      ? `/${strippedUnsubPath}`
      : '/newsletter/unsubscribe'

    // Paginate and dispatch in BATCH_SIZE chunks so large lists do not exhaust memory or spike concurrency
    let page = 1
    let hasMore = true
    let totalMatched = 0
    let sentCount = 0
    let renderedHtml: string | null = null

    while (hasMore) {
      const batch = await payload.find({
        collection: 'subscribers',
        where: whereClause,
        limit: BATCH_SIZE,
        page,
        depth: 0,
        overrideAccess: true,
      })

      const docs = batch.docs || []
      if (docs.length === 0) break

      totalMatched += docs.length

      if (renderedHtml === null) {
        const contentHtml = convertLexicalToHTML({ data: effectiveMessage })
        renderedHtml = await renderNewsletterHtml(
          headline,
          contentHtml,
          serverUrl,
          readEmailTemplate,
        )
      }

      const htmlTemplate = renderedHtml
      const batchResults = await Promise.allSettled(
        docs.map(async (subscriber: any) => {
          if (!subscriber?.email || typeof subscriber.email !== 'string') return false

          const token = generateUnsubscribeToken(
            subscriber.id,
            subscriber.email,
            normalizedNewsletterId,
          )
          const unsubscribeUrl =
            `${serverUrl}${cleanUnsubPath}` +
            `?q=${encodeURIComponent(token)}` +
            `&email=${encodeURIComponent(subscriber.email)}` +
            `&newsletterId=${encodeURIComponent(normalizedNewsletterId)}`

          const finalHtml = htmlTemplate.replace(/\{\{UNSUBSCRIBE_URL\}\}/g, () => unsubscribeUrl)

          await payload.sendEmail({
            to: subscriber.email,
            subject: headline,
            html: finalHtml,
          })

          return true
        }),
      )

      sentCount += batchResults.filter((r) => r.status === 'fulfilled' && r.value === true).length
      hasMore = Boolean(batch.hasNextPage)
      page += 1
    }

    if (totalMatched === 0) {
      return {
        success: false,
        sentCount: 0,
        message:
          newsletterCategoryIds.length > 0
            ? 'No active subscribers found matching the selected newsletter categories.'
            : 'No active subscribers found to send the newsletter to.',
      }
    }

    if (sentCount === 0) {
      return {
        success: false,
        sentCount: 0,
        message: 'Failed to send newsletter to matching subscribers.',
      }
    }

    return {
      success: true,
      sentCount,
      message:
        newsletterCategoryIds.length > 0
          ? `Newsletter sent successfully to ${sentCount} matching subscriber${sentCount === 1 ? '' : 's'}.`
          : `Newsletter sent successfully to ${sentCount} active subscriber${sentCount === 1 ? '' : 's'}.`,
    }
  } catch (error) {
    console.error('Error sending newsletter to subscribers:', error)
    return { success: false, message: 'Failed to send newsletter. Please try again later.' }
  }
}
