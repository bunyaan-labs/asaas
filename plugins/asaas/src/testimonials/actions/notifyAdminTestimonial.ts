import type { Payload } from 'payload'
import { escapeHtml, notify } from '@bunyaan/payload-realtime'
import { getServerSideURL } from '@/core'

interface NotifyAdminInput {
  payload: Payload
  testimonialDocId: string
  authorName: string
  rating: number
  testimonialText: string
  hasPhoto: boolean
  collectionSlug?: string
}

/**
 * Sends a multi-channel notification (Email + Real-Time Toast + Admin Alert)
 * via `@bunyaan/payload-realtime` when a new testimonial is submitted.
 */
export async function notifyAdminOnTestimonialSubmitted({
  payload,
  testimonialDocId,
  authorName,
  rating,
  testimonialText,
  hasPhoto,
  collectionSlug = 'social-testimonials',
}: NotifyAdminInput): Promise<void> {
  const serverUrl = getServerSideURL()
  const relativeAdminUrl = `/admin/collections/${collectionSlug}/${testimonialDocId}`
  const adminUrl = `${serverUrl}${relativeAdminUrl}`
  const stars = '★'.repeat(rating) + '☆'.repeat(5 - rating)
  const photoNote = hasPhoto
    ? '<p style="color: #64748b; font-size: 13px; margin: 10px 0 0 0;">Photo was attached with this submission.</p>'
    : ''

  const emailContent = `
    <p style="font-size: 15px; color: #475569; margin: 0 0 16px 0;">
      A customer has submitted a new testimonial awaiting your review.
    </p>
    <div style="background: #f8fafc; border-left: 4px solid #f59e0b; padding: 16px; margin: 16px 0; border-radius: 0 8px 8px 0;">
      <p style="margin: 0 0 8px 0; font-weight: 700; color: #0f172a; font-size: 16px;">${escapeHtml(authorName)}</p>
      <p style="margin: 0 0 8px 0; color: #f59e0b; font-size: 18px; letter-spacing: 2px;">${stars} (${rating}/5)</p>
      <blockquote style="margin: 0; color: #334155; font-style: italic; font-size: 14px; line-height: 1.6;">
        &ldquo;${escapeHtml(testimonialText)}&rdquo;
      </blockquote>
      ${photoNote}
    </div>
  `

  try {
    await notify({
      event: 'TESTIMONIAL_SUBMITTED',
      recipients: 'admins',
      channels: ['email', 'realtime', 'alert'],
      payload,
      subject: `[Review Needed] New ${rating}-star Testimonial from ${authorName}`,
      emailContent,
      cta: {
        url: adminUrl,
        buttonLabel: 'Review & Approve in Admin Panel',
      },
      data: {
        testimonialId: String(testimonialDocId),
        authorName,
        rating,
        testimonialText,
        hasPhoto,
        adminUrl,
      },
      alert: {
        reference: {
          relationTo: collectionSlug as any,
          value: String(testimonialDocId),
        },
        classification: 'warning',
        priority: '4',
        title: 'New Testimonial Submitted',
        description: `"${authorName}" submitted a ${rating}-star testimonial awaiting review and approval.`,
        icon: '💬',
        url: relativeAdminUrl,
        isDismissible: false,
      },
    })
  } catch (err) {
    payload?.logger?.warn?.(
      `[asaas:testimonials] Failed to notify admins for testimonial ${testimonialDocId}: ${err instanceof Error ? err.message : String(err)}`,
    )
  }
}

