'use server'

import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
import { convertLexicalToHTML } from '@payloadcms/richtext-lexical/html'
import type { SendNewsletterResult } from './sendNewsletterToSubscribers.action'
import { sanitizeHtml, htmlEscape } from '../../utils/sanitize'
import { resolveServerUrl } from '../../utils/url'

async function renderTestEmailHtml(
  headline: string,
  contentHtml: string,
  serverUrl: string,
  readEmailTemplateFn?: ((args: any) => Promise<string | null | undefined>) | null,
  locale: string = 'en',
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
    <html lang="${locale}">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>[TEST] ${safeHeadline}</title>
      </head>
      <body style="font-family: sans-serif; padding: 20px; color: #333; max-width: 600px; margin: 0 auto;">
        <p style="background: #fff3cd; color: #856404; padding: 8px 12px; border-radius: 4px; display: inline-block;">
          [TEST PREVIEW]
        </p>
        <h2>${safeHeadline}</h2>
        <div>${safeContent}</div>
      </body>
    </html>
  `
}

export const sendTestNewsletter = async (
  newsletterMessage: SerializedEditorState,
  subject: string,
  testEmails: string[],
): Promise<SendNewsletterResult> => {
  const { headers: getHeaders } = await import('next/headers')
  const { getPayload } = await import('payload')
  // @ts-ignore
  const config = await import('@payload-config').then((m) => m.default || m)
  const payload = await getPayload({ config })
  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  // ── Authorization using request-safe role checks (fixes Issue #11) ────────
  const { getMarketingConfig } = await import('../../utils/config')
  const { roleChecks, readEmailTemplate } = getMarketingConfig(payload)
  if (!roleChecks.isAdmin(user as any)) {
    return { success: false, message: 'Unauthorized' }
  }

  try {
    const emails = Array.isArray(testEmails) ? testEmails : []

    if (emails.length === 0) {
      return { success: false, message: 'No test email addresses configured.' }
    }

    const serverUrl = resolveServerUrl(headers)
    const headline =
      typeof subject === 'string' && subject.trim() ? subject.trim() : 'Newsletter Test'
    const contentHtml = convertLexicalToHTML({ data: newsletterMessage })
    const html = await renderTestEmailHtml(headline, contentHtml, serverUrl, readEmailTemplate)

    await Promise.allSettled(
      emails.map(async (email: string) => {
        if (!email || typeof email !== 'string') return
        await payload.sendEmail({
          to: email.trim(),
          subject: `Test Newsletter - ${headline}`,
          html,
        })
      }),
    )

    return { success: true, message: 'Test newsletter sent successfully to test addresses.' }
  } catch (error) {
    console.error('Error sending test newsletter:', error)
    return { success: false, message: 'Failed to send test newsletter. Please try again later.' }
  }
}
