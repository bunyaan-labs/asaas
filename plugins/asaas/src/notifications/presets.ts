import type { Payload } from 'payload'
import {
  dispatchEmail,
  notify,
  renderEmailTemplate,
  escapeHtml,
} from '@bunyaan/payload-realtime'
import { resolveActiveServerUrl } from '../core/utils/getURL'
import { getBookingPaymentStatusLabel } from '../reservations/utils/servicePayment'

// ─────────────────────────────────────────────────────────────────────────────
// Private Formatting Utilities
// ─────────────────────────────────────────────────────────────────────────────

function formatDateTime(iso?: string | null): string {
  if (!iso) return 'N/A'
  try {
    return new Date(iso).toLocaleString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return String(iso)
  }
}

function formatCurrency(amount: number, currency: string = 'USD'): string {
  return `${currency.toUpperCase()} ${Number(amount || 0).toFixed(2)}`
}

async function resolveServerUrl(req?: any): Promise<string> {
  return await resolveActiveServerUrl(req)
}

/**
 * Strips non-serializable framework objects (`payload`, `req`) before attaching
 * event arguments as notification payload data.
 */
function sanitizeEventArgs<T extends Record<string, any>>(args: T): Omit<T, 'payload' | 'req'> {
  const { payload: _payload, req: _req, ...rest } = args as Record<string, any>
  return rest as Omit<T, 'payload' | 'req'>
}

async function resolveCustomerUserId(
  payload: Payload,
  explicitUserId?: string | null,
  customerEmail?: string | null,
): Promise<string | null> {
  if (explicitUserId) return String(explicitUserId)
  if (!customerEmail || typeof (payload as any)?.find !== 'function') return null

  try {
    const res = await (payload as any).find({
      collection: 'users',
      where: { email: { equals: customerEmail } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    const doc = res?.docs?.[0]
    return doc?.id ? String(doc.id) : null
  } catch {
    return null
  }
}

async function dispatchCustomerInAppAlert({
  payload,
  customerUserId,
  event,
  data,
  subject,
  content,
  alert,
}: {
  payload: Payload
  customerUserId: string | null
  event: string
  data: Record<string, any>
  subject: string
  content: string
  alert: {
    title: string
    description: string
    classification?: 'info' | 'warning' | 'danger'
    priority?: '1' | '2' | '3' | '4' | '5'
    icon?: string
    url?: string
    alertType?: string
    reference?: { relationTo: string; value: string }
  }
}): Promise<void> {
  if (!customerUserId) return
  await notify({
    event,
    data,
    recipients: [customerUserId],
    channels: ['alert', 'realtime'],
    payload,
    subject,
    content,
    alert,
  }).catch(() => {})
}

// ─────────────────────────────────────────────────────────────────────────────
// 0. CONTACT FORM SUBMISSION
// ─────────────────────────────────────────────────────────────────────────────

export interface ContactSubmittedNotificationArgs {
  contactId: string
  name: string
  email: string
  phone?: string | null
  subject?: string | null
  message: string
  submittedAt?: string | Date | null
  locale?: string
  /**
   * A Payload instance. Required for standalone usage.
   * When omitted, the function is a no-op and logs a warning.
   */
  payload?: Payload
  req?: any
}

export async function notifyContactSubmitted(
  args: ContactSubmittedNotificationArgs,
): Promise<void> {
  const { payload } = args

  if (!payload) {
    console.warn(
      '[asaas:notifications] notifyContactSubmitted called without a Payload instance. ' +
        'Pass { payload } to send the notification.',
    )
    return
  }

  try {
    const serverUrl = await resolveServerUrl(args.req)
    const submittedDate = formatDateTime(
      args.submittedAt ? String(args.submittedAt) : new Date().toISOString(),
    )
    const contactSubject = args.subject ? escapeHtml(args.subject) : 'General Inquiry'

    const adminEmailBody = `
      <p style="font-size: 16px; color: #2d3748; margin-bottom: 16px;">
        A new contact message has been received from <strong>${escapeHtml(args.name)}</strong>.
      </p>
      <div style="background-color: #f8fafc; border-radius: 16px; border: 1px solid #e2e8f0; padding: 20px; margin-bottom: 24px;">
        <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 16px;">
          <tr><td style="padding: 8px 0; color: #718096; font-weight: 600; width: 30%;">👤 From:</td><td style="padding: 8px 0; color: #1a202c; font-weight: 700;">${escapeHtml(args.name)}</td></tr>
          <tr><td style="padding: 8px 0; color: #718096; font-weight: 600;">✉️ Email:</td><td style="padding: 8px 0; color: #2b6cb0; font-weight: 600;"><a href="mailto:${escapeHtml(args.email)}" style="color: #2b6cb0; text-decoration: underline;">${escapeHtml(args.email)}</a></td></tr>
          ${args.phone ? `<tr><td style="padding: 8px 0; color: #718096; font-weight: 600;">📞 Phone:</td><td style="padding: 8px 0; color: #1a202c;">${escapeHtml(args.phone)}</td></tr>` : ''}
          <tr><td style="padding: 8px 0; color: #718096; font-weight: 600;">🏷️ Subject:</td><td style="padding: 8px 0; color: #1a202c; font-weight: 700;">${contactSubject}</td></tr>
          <tr><td style="padding: 8px 0; color: #718096; font-weight: 600;">🗓️ Submitted At:</td><td style="padding: 8px 0; color: #718096;">${submittedDate}</td></tr>
        </table>
        <div style="margin-top: 16px; padding: 16px; background-color: #ffffff; border-radius: 8px; border: 1px solid #e2e8f0;">
          <span style="font-size: 12px; text-transform: uppercase; color: #718096; font-weight: bold; display: block; margin-bottom: 8px;">Message:</span>
          <p style="margin: 0; font-size: 14px; color: #2d3748; line-height: 1.6; white-space: pre-wrap;">${escapeHtml(args.message)}</p>
        </div>
      </div>
    `

    const contentSnippet = args.subject
      ? `${args.subject} — ${args.message.slice(0, 100)}`
      : args.message.slice(0, 100)

    // 1. Send receipt confirmation email to the guest or member who submitted the form (isolated task)
    const sendGuestEmailTask = (async () => {
      if (!args.email || args.email.endsWith('@temp-phone-auth.com')) return
      try {
        const isArabic = Boolean(args.locale?.startsWith('ar'))
        const userSubject = isArabic
          ? 'تم استلام رسالتك — شكراً لتواصلك معنا'
          : `We've received your message — Thank you for contacting us`
        const userHeadline = isArabic ? 'تم استلام رسالتك بنجاح' : 'We Received Your Message'

        const userEmailBody = isArabic
          ? `
          <div dir="rtl" style="text-align: right; font-family: inherit;">
            <p style="font-size: 16px; color: #2d3748; margin-bottom: 16px;">
              مرحباً <strong>${escapeHtml(args.name || '')}</strong>،
            </p>
            <p style="font-size: 15px; color: #4a5568; line-height: 1.8; margin-bottom: 24px;">
              شكراً لتواصلك معنا! لقد استلمنا رسالتك وسيقوم فريقنا بالرد عليك في أقرب وقت ممكن.
            </p>
            <div style="background-color: #f8fafc; border-radius: 16px; border: 1px solid #e2e8f0; padding: 20px; margin-bottom: 24px;">
              <h4 style="margin: 0 0 12px 0; font-size: 13px; text-transform: uppercase; color: #718096; letter-spacing: 0.5px;">ملخص استفسارك</h4>
              <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                <tr><td style="padding: 6px 0; color: #718096; font-weight: 600; width: 30%;">الموضوع:</td><td style="padding: 6px 0; color: #1a202c; font-weight: 700;">${contactSubject}</td></tr>
                <tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">تاريخ الإرسال:</td><td style="padding: 6px 0; color: #718096;">${submittedDate}</td></tr>
              </table>
              <div style="margin-top: 14px; padding: 14px; background-color: #ffffff; border-radius: 8px; border: 1px solid #e2e8f0;">
                <span style="font-size: 11px; text-transform: uppercase; color: #a0aec0; font-weight: 700; display: block; margin-bottom: 6px;">نص رسالتك</span>
                <p style="margin: 0; font-size: 14px; color: #4a5568; line-height: 1.8; white-space: pre-wrap;">${escapeHtml(args.message)}</p>
              </div>
            </div>
            <p style="font-size: 14px; color: #718096; line-height: 1.6; margin: 0;">
              إذا كان استفسارك عاجلاً، يمكنك الرد مباشرة على هذه الرسالة.
            </p>
          </div>
        `
          : `
          <p style="font-size: 16px; color: #2d3748; margin-bottom: 16px;">
            Hi <strong>${escapeHtml(args.name || 'there')}</strong>,
          </p>
          <p style="font-size: 15px; color: #4a5568; line-height: 1.6; margin-bottom: 24px;">
            Thank you for reaching out to us! We have received your message and our team will get back to you as soon as possible.
          </p>
          <div style="background-color: #f8fafc; border-radius: 16px; border: 1px solid #e2e8f0; padding: 20px; margin-bottom: 24px;">
            <h4 style="margin: 0 0 12px 0; font-size: 13px; text-transform: uppercase; color: #718096; letter-spacing: 0.5px;">Summary of Your Inquiry</h4>
            <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
              <tr><td style="padding: 6px 0; color: #718096; font-weight: 600; width: 30%;">Subject:</td><td style="padding: 6px 0; color: #1a202c; font-weight: 700;">${contactSubject}</td></tr>
              <tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Submitted:</td><td style="padding: 6px 0; color: #718096;">${submittedDate}</td></tr>
            </table>
            <div style="margin-top: 14px; padding: 14px; background-color: #ffffff; border-radius: 8px; border: 1px solid #e2e8f0;">
              <span style="font-size: 11px; text-transform: uppercase; color: #a0aec0; font-weight: 700; display: block; margin-bottom: 6px;">Your Message</span>
              <p style="margin: 0; font-size: 14px; color: #4a5568; line-height: 1.6; white-space: pre-wrap;">${escapeHtml(args.message)}</p>
            </div>
          </div>
          <p style="font-size: 14px; color: #718096; line-height: 1.5; margin: 0;">
            If your inquiry is urgent, please feel free to reply directly to this email.
          </p>
        `

        const userHtml = await renderEmailTemplate(
          {
            headline: userHeadline,
            content: userEmailBody,
            cta: {
              url: `${serverUrl}/contact?status=received${args.subject ? `&inquiry=${encodeURIComponent(args.subject)}` : ''}`,
              buttonLabel: isArabic ? 'متابعة الاستفسار' : 'View Contact Page',
            },
          },
          { payload },
        )

        const emailResult = await dispatchEmail({
          payload,
          to: args.email,
          subject: userSubject,
          html: userHtml,
        })
        if (!emailResult.success && emailResult.error) {
          payload.logger?.warn?.(
            `[asaas:notifications] Failed to send contact receipt email: ${emailResult.error}`,
          )
        }
      } catch (err: any) {
        payload.logger?.warn?.(
          `[asaas:notifications] Failed to send contact receipt email to ${args.email}: ${err?.message || err}`,
        )
      }
    })()

    // 2. Dispatch alert, realtime toast, and branded notification to administrators
    const adminNotificationTask = notify({
      event: 'CONTACT_SUBMITTED',
      data: sanitizeEventArgs(args),
      recipients: 'admins',
      channels: ['email', 'realtime', 'alert'],
      payload,
      subject: `New Contact Message: ${escapeHtml(args.name)}`,
      content: `New message from ${args.name}: ${contentSnippet}`,
      emailContent: adminEmailBody,
      cta: {
        url: `${serverUrl}/admin/collections/contacts/${args.contactId}`,
        buttonLabel: 'View Contact Submission',
      },
      alert: {
        title: `New Contact Submission: ${args.name}`,
        description: contentSnippet,
        classification: 'info',
        priority: '3',
        icon: 'Mail',
        url: `/admin/collections/contacts/${args.contactId}`,
        alertType: 'contact_submitted',
        reference: {
          relationTo: 'contacts',
          value: args.contactId,
        },
      },
    }).catch(() => {})

    await Promise.allSettled([sendGuestEmailTask, adminNotificationTask])
  } catch (error) {
    console.error('[asaas:notifications] Failed to send contact submitted notification:', error)
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. ORDER PLACED
// ─────────────────────────────────────────────────────────────────────────────

export interface OrderPlacedNotificationItem {
  title: string
  quantity: number
  price: number
  thumbnail?: string | null
  variations?: string | null
  slug?: string | null
}

export interface OrderPlacedShippingAddress {
  recipientName?: string
  firstName?: string
  lastName?: string
  company?: string
  phone?: string
  address?: string
  addressLine1?: string
  addressLine2?: string
  city?: string
  state?: string
  postalCode?: string
  country?: string
  notes?: string
}

export interface OrderPlacedDeliveryMethod {
  zoneName?: string | null
  methodTitle?: string | null
  methodCode?: string | null
  estimatedDays?: string | null
  deliveryCost?: number | null
  freeDeliveryApplied?: boolean | null
}

export interface OrderPlacedNotificationArgs {
  orderId: string
  reference?: string | null
  userId?: string | null
  customerName?: string | null
  customerEmail?: string | null
  amount: number
  subtotal?: number | null
  deliveryCost?: number | null
  taxAmount?: number | null
  currency?: string
  paymentMethod?: string | null
  paymentGateway?: string | null
  items: OrderPlacedNotificationItem[]
  orderType?: 'product' | 'booking' | string | null
  bookingDetails?: {
    serviceName: string
    serviceDuration?: number | null
    specialistName?: string | null
    appointmentTime?: string | null
    reservationId?: string | null
  } | null
  shippingAddress?: OrderPlacedShippingAddress | null
  deliveryMethod?: OrderPlacedDeliveryMethod | null
  /**
   * A Payload instance. Required for standalone usage.
   * When omitted, the function is a no-op and logs a warning.
   */
  payload?: Payload
  req?: any
}

function resolveImageUrl(url?: string | null, serverUrl?: string): string | null {
  if (!url) return null
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) return url
  if (serverUrl && url.startsWith('/')) {
    return `${serverUrl.replace(/\/+$/, '')}${url}`
  }
  return url
}

function formatAddressLines(address?: OrderPlacedShippingAddress | null): string[] {
  if (!address) return []
  const lines: string[] = []

  const primary = address.addressLine1 || address.address
  if (primary) lines.push(primary)
  if (address.addressLine2) lines.push(address.addressLine2)

  const cityStatePostal = [address.city, address.state, address.postalCode]
    .filter(Boolean)
    .join(', ')
  if (cityStatePostal) lines.push(cityStatePostal)

  if (address.country) lines.push(address.country)

  return lines
}

function resolveRecipientName(
  address?: OrderPlacedShippingAddress | null,
  fallbackCustomerName?: string | null,
): string {
  if (!address) return fallbackCustomerName || 'Customer'
  if (address.recipientName) return address.recipientName
  const combined = [address.firstName, address.lastName].filter(Boolean).join(' ')
  if (combined) return combined
  return fallbackCustomerName || 'Customer'
}

export async function notifyOrderPlaced(args: OrderPlacedNotificationArgs): Promise<void> {
  const { payload } = args

  if (!payload) {
    console.warn(
      '[asaas:notifications] notifyOrderPlaced called without a Payload instance. ' +
        'Pass { payload } to send the notification.',
    )
    return
  }

  try {
    const serverUrl = await resolveServerUrl(args.req)
    const currency = (args.currency || 'USD').toUpperCase()

    let populatedItems: OrderPlacedNotificationItem[] = args.items ? [...args.items] : []
    let populatedShippingAddress: OrderPlacedShippingAddress | null = args.shippingAddress || null
    let populatedDeliveryMethod: OrderPlacedDeliveryMethod | null = args.deliveryMethod || null
    let populatedDeliveryCost: number =
      typeof args.deliveryCost === 'number' ? args.deliveryCost : 0
    let populatedTaxAmount: number = typeof args.taxAmount === 'number' ? args.taxAmount : 0
    const hasExplicitDeliveryCost = typeof args.deliveryCost === 'number'
    const hasExplicitTaxAmount = typeof args.taxAmount === 'number'
    let populatedCustomerName = args.customerName || null
    let populatedCustomerEmail = args.customerEmail || ''

    if (args.orderId && payload && typeof payload.findByID === 'function') {
      try {
        const orderDoc: any = await payload
          .findByID({
            collection: 'orders' as any,
            id: args.orderId,
            depth: 2,
            overrideAccess: true,
          })
          .catch(() => null)

        if (orderDoc) {
          if (!populatedCustomerName || populatedCustomerName === 'Customer') {
            const txList = Array.isArray(orderDoc.transactions) ? orderDoc.transactions : []
            const firstTx = typeof txList[0] === 'object' ? txList[0] : null
            const subObj =
              typeof orderDoc.subscription === 'object' ? orderDoc.subscription : null
            populatedCustomerName =
              (orderDoc.shippingAddress
                ? [orderDoc.shippingAddress.firstName, orderDoc.shippingAddress.lastName]
                    .filter(Boolean)
                    .join(' ')
                : null) ||
              (typeof orderDoc.customer === 'object' ? orderDoc.customer?.name : null) ||
              orderDoc.customerName ||
              (typeof firstTx?.metadata?.recipientName === 'string'
                ? firstTx.metadata.recipientName.trim()
                : null) ||
              (typeof subObj?.metadata?.recipientName === 'string'
                ? subObj.metadata.recipientName.trim()
                : null) ||
              null
          }
          if (!populatedCustomerEmail) {
            populatedCustomerEmail =
              orderDoc.customerEmail ||
              (typeof orderDoc.customer === 'object' ? orderDoc.customer?.email : null) ||
              ''
          }
          if (!populatedShippingAddress && orderDoc.shippingAddress) {
            populatedShippingAddress = orderDoc.shippingAddress
          }
          if (!populatedDeliveryMethod && orderDoc.deliveryMethod) {
            populatedDeliveryMethod = orderDoc.deliveryMethod
          }
          if (
            !hasExplicitDeliveryCost &&
            typeof orderDoc.deliveryMethod?.deliveryCost === 'number'
          ) {
            populatedDeliveryCost = orderDoc.deliveryMethod.deliveryCost
          }
          if (!hasExplicitTaxAmount && typeof orderDoc.taxAmount === 'number') {
            populatedTaxAmount = orderDoc.taxAmount
          }

          if (Array.isArray(orderDoc.items) && orderDoc.items.length > 0) {
            const enriched = orderDoc.items.map((oi: any, idx: number) => {
              const prod = typeof oi.product === 'object' ? oi.product : null
              const variant = typeof oi.variant === 'object' ? oi.variant : null

              let variationsText = ''
              if (variant) {
                if (Array.isArray(variant.options) && variant.options.length > 0) {
                  variationsText = variant.options
                    .map((o: any) => (typeof o === 'object' ? o.label || o.value : o))
                    .filter(Boolean)
                    .join(', ')
                } else if (variant.title && variant.title !== prod?.title) {
                  variationsText = variant.title
                }
              }

              const rawThumb =
                (typeof variant?.image === 'object'
                  ? variant?.image?.url || variant?.image?.thumbnailURL
                  : null) ||
                (typeof prod?.thumbnail === 'object'
                  ? prod?.thumbnail?.url || prod?.thumbnail?.thumbnailURL
                  : null) ||
                (typeof prod?.gallery?.[0] === 'object' ? prod?.gallery?.[0]?.url : null) ||
                null

              const existingArgItem = populatedItems[idx]

              return {
                title: existingArgItem?.title || prod?.title || oi.title || `Product #${idx + 1}`,
                quantity: existingArgItem?.quantity || oi.quantity || 1,
                price:
                  typeof existingArgItem?.price === 'number'
                    ? existingArgItem.price
                    : typeof oi.price === 'number'
                      ? oi.price
                      : 0,
                thumbnail: existingArgItem?.thumbnail || rawThumb || null,
                variations: existingArgItem?.variations || variationsText || null,
              }
            })

            if (
              populatedItems.length === 0 ||
              populatedItems.every((it) => !it.thumbnail && !it.variations)
            ) {
              populatedItems = enriched
            }
          }
        }
      } catch {
        // Fallback gracefully
      }
    }

    const calculatedSubtotal = populatedItems.reduce(
      (sum, it) => sum + Number(it.price || 0) * Math.max(1, Number(it.quantity) || 1),
      0,
    )
    const itemsSubtotal =
      typeof args.subtotal === 'number' && args.subtotal > 0
        ? args.subtotal
        : calculatedSubtotal > 0
          ? calculatedSubtotal
          : Math.max(0, args.amount - populatedDeliveryCost - populatedTaxAmount)

    const totalPaid =
      typeof args.amount === 'number' && args.amount > 0
        ? args.amount
        : itemsSubtotal + populatedDeliveryCost + populatedTaxAmount

    const customerDisplayName =
      resolveRecipientName(populatedShippingAddress, populatedCustomerName) || 'Customer'
    const finalCustomerEmail = populatedCustomerEmail || args.customerEmail
    const orderRef = args.reference || args.orderId.slice(-8)
    const paymentMethodDisplay = (args.paymentMethod || args.paymentGateway || 'Card').toUpperCase()

    // ── Build Items Table HTML ──────────────────────────────────────────────
    const itemsRowsHtml = populatedItems
      .map((item) => {
        const qty = Math.max(1, Number(item.quantity) || 1)
        const itemTotal = Number(item.price || 0) * qty
        const thumbUrl = resolveImageUrl(item.thumbnail, serverUrl)

        const thumbDisplay = thumbUrl
          ? `<img src="${escapeHtml(thumbUrl)}" alt="${escapeHtml(item.title)}" width="52" height="52" style="width: 52px; height: 52px; object-fit: cover; border-radius: 8px; border: 1px solid #e2e8f0; display: block;" />`
          : `<div style="width: 52px; height: 52px; border-radius: 8px; background-color: #edf2f7; border: 1px solid #e2e8f0; text-align: center; line-height: 52px; font-size: 20px;">📦</div>`

        return `
        <tr style="border-bottom: 1px solid #edf2f7;">
          <td style="padding: 12px 6px; vertical-align: top; width: 60px;">
            ${thumbDisplay}
          </td>
          <td style="padding: 12px 10px; vertical-align: top;">
            <div style="font-weight: 700; color: #1a202c; font-size: 14px; line-height: 1.4;">
              ${escapeHtml(item.title)}
            </div>
            ${
              item.variations
                ? `<div style="font-size: 12px; color: #4a5568; margin-top: 3px; font-weight: 500;">
                    <span style="color: #718096;">Variation:</span> <strong>${escapeHtml(item.variations)}</strong>
                  </div>`
                : ''
            }
            <div style="font-size: 12px; color: #718096; margin-top: 3px;">
              Price: ${formatCurrency(item.price, currency)}
            </div>
          </td>
          <td style="padding: 12px 6px; text-align: center; vertical-align: top; color: #2d3748; font-weight: 600;">
            ×${qty}
          </td>
          <td style="padding: 12px 6px; text-align: right; vertical-align: top; font-weight: 700; color: #1a202c;">
            ${formatCurrency(itemTotal, currency)}
          </td>
        </tr>`
      })
      .join('')

    // ── Build Customer Address HTML ─────────────────────────────────────────
    const addressLines = formatAddressLines(populatedShippingAddress)
    const phone = populatedShippingAddress?.phone
      ? `Phone: ${escapeHtml(populatedShippingAddress.phone)}`
      : ''
    const shippingAddressHtml =
      addressLines.length > 0 || phone
        ? `
      <div style="margin-top: 20px; padding: 16px 18px; background-color: #f7fafc; border-radius: 12px; border: 1px solid #e2e8f0;">
        <h4 style="margin: 0 0 8px 0; font-size: 12px; text-transform: uppercase; color: #718096; letter-spacing: 0.5px; font-weight: 700;">
          Customer &amp; Delivery Address
        </h4>
        <p style="margin: 0; font-size: 14px; color: #2d3748; line-height: 1.6;">
          <strong>${escapeHtml(customerDisplayName)}</strong><br/>
          ${addressLines.map((l) => escapeHtml(l)).join('<br/>')}
          ${phone ? `<br/>${phone}` : ''}
        </p>
      </div>`
        : ''

    // ── Build Chosen Shipping Method HTML ───────────────────────────────────
    const shippingMethodTitle =
      populatedDeliveryMethod?.methodTitle ||
      (populatedDeliveryCost > 0 ? 'Standard Delivery' : null)
    const shippingZone = populatedDeliveryMethod?.zoneName
      ? `Shipping Zone: <strong>${escapeHtml(populatedDeliveryMethod.zoneName)}</strong>`
      : ''
    const shippingEstimated = populatedDeliveryMethod?.estimatedDays
      ? `Estimated Delivery: <strong>${escapeHtml(populatedDeliveryMethod.estimatedDays)}</strong>`
      : ''
    const deliveryCostDisplay =
      populatedDeliveryCost > 0
        ? formatCurrency(populatedDeliveryCost, currency)
        : populatedDeliveryMethod?.freeDeliveryApplied || populatedDeliveryCost === 0
          ? '<span style="color: #38a169; font-weight: 700;">Free</span>'
          : formatCurrency(0, currency)

    const shippingMethodHtml =
      shippingMethodTitle || populatedDeliveryMethod
        ? `
      <div style="margin-top: 16px; padding: 14px 18px; background-color: #f0f7ff; border-radius: 12px; border: 1px solid #bee3f8;">
        <div style="font-size: 11px; text-transform: uppercase; color: #2b6cb0; font-weight: 700; letter-spacing: 0.5px; margin-bottom: 4px;">
          Chosen Shipping Method
        </div>
        <div style="font-size: 15px; font-weight: 700; color: #1a202c;">
          ${escapeHtml(shippingMethodTitle || 'Standard Delivery')}
        </div>
        ${shippingZone ? `<div style="font-size: 13px; color: #4a5568; margin-top: 3px;">${shippingZone}</div>` : ''}
        ${shippingEstimated ? `<div style="font-size: 13px; color: #4a5568; margin-top: 3px;">${shippingEstimated}</div>` : ''}
        <div style="font-size: 13px; color: #4a5568; margin-top: 3px;">
          Price for Delivery: <strong>${deliveryCostDisplay}</strong>
        </div>
      </div>`
        : ''

    // ── Build Price Breakdown Totals HTML ───────────────────────────────────
    const totalsHtml = `
      <div style="border-top: 2px solid #e2e8f0; margin-top: 16px; padding-top: 14px;">
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr>
            <td style="padding: 5px 6px; color: #718096; font-weight: 500;">Subtotal:</td>
            <td style="padding: 5px 6px; text-align: right; color: #1a202c; font-weight: 600;">
              ${formatCurrency(itemsSubtotal, currency)}
            </td>
          </tr>
          <tr>
            <td style="padding: 5px 6px; color: #718096; font-weight: 500;">
              Price for Delivery${shippingMethodTitle ? ` (${escapeHtml(shippingMethodTitle)})` : ''}:
            </td>
            <td style="padding: 5px 6px; text-align: right; color: #1a202c; font-weight: 600;">
              ${deliveryCostDisplay}
            </td>
          </tr>
          <tr>
            <td style="padding: 5px 6px; color: #718096; font-weight: 500;">Taxes:</td>
            <td style="padding: 5px 6px; text-align: right; color: #1a202c; font-weight: 600;">
              ${formatCurrency(populatedTaxAmount, currency)}
            </td>
          </tr>
          <tr style="border-top: 2px solid #cbd5e0;">
            <td style="padding: 12px 6px 4px 6px; font-size: 16px; font-weight: 800; color: #1a202c;">Total Paid:</td>
            <td style="padding: 12px 6px 4px 6px; text-align: right; font-size: 18px; font-weight: 900; color: #2b6cb0;">
              ${formatCurrency(totalPaid, currency)}
            </td>
          </tr>
        </table>
      </div>`

    // ── Build Admin Link Button HTML ────────────────────────────────────────
    const adminOrderUrl = `${serverUrl}/admin/collections/orders/${encodeURIComponent(args.orderId)}`
    const viewOrderButtonHtml = `
      <div style="text-align: center; margin-top: 28px; margin-bottom: 8px;">
        <a href="${adminOrderUrl}" style="display: inline-block; background-color: #2b6cb0; color: #ffffff; padding: 13px 32px; border-radius: 8px; text-decoration: none; font-weight: 700; font-size: 15px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
          View Order
        </a>
      </div>`

    // ── Customer Order Confirmation Email ───────────────────────────────────
    const customerEmailBody = `
      <p style="font-size: 16px; color: #2d3748; margin-bottom: 16px;">
        Hi <strong>${escapeHtml(customerDisplayName)}</strong>,
      </p>
      <p style="font-size: 15px; color: #4a5568; line-height: 1.6; margin-bottom: 24px;">
        Thank you for your purchase! We have successfully received your order and our team is preparing it for fulfillment.
      </p>
      <div style="background-color: #f8fafc; border-radius: 16px; border: 1px solid #e2e8f0; padding: 20px; margin-bottom: 24px;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 12px; border-bottom: 1px solid #e2e8f0; padding-bottom: 12px;">
          <div>
            <span style="font-size: 11px; text-transform: uppercase; color: #718096; font-weight: bold;">Order Reference</span>
            <div style="font-size: 15px; font-weight: 800; color: #1a202c;">#${escapeHtml(orderRef)}</div>
          </div>
          <div style="text-align: right;">
            <span style="font-size: 11px; text-transform: uppercase; color: #718096; font-weight: bold;">Payment Method</span>
            <div style="font-size: 14px; font-weight: 700; color: #2b6cb0;">${escapeHtml(paymentMethodDisplay)}</div>
          </div>
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 16px;">
          <thead>
            <tr style="border-bottom: 2px solid #cbd5e0; color: #718096; font-size: 12px; text-transform: uppercase;">
              <th style="text-align: left; padding: 8px 6px; width: 60px;">Item</th>
              <th style="text-align: left; padding: 8px 10px;">Product</th>
              <th style="text-align: center; padding: 8px 6px; width: 50px;">Qty</th>
              <th style="text-align: right; padding: 8px 6px; width: 80px;">Total</th>
            </tr>
          </thead>
          <tbody>${itemsRowsHtml}</tbody>
        </table>
        ${totalsHtml}
        ${shippingAddressHtml}
        ${shippingMethodHtml}
      </div>
    `

    const customerHtml = await renderEmailTemplate(
      {
        headline: `Order Confirmed: #${orderRef}`,
        content: customerEmailBody,
        cta: {
          url: `${serverUrl}/my-account/orders?tab=ecommerce&orderId=${encodeURIComponent(args.orderId)}${args.reference ? `&ref=${encodeURIComponent(args.reference)}` : ''}`,
          buttonLabel: 'View Your Order',
        },
      },
      { payload },
    )

    // Send customer order confirmation email only for physical/digital store products.
    // Booking and subscription customers receive dedicated confirmation emails + Stripe payment receipt.
    if (finalCustomerEmail && args.orderType !== 'booking' && args.orderType !== 'subscription') {
      const emailResult = await dispatchEmail({
        payload,
        to: finalCustomerEmail,
        subject: `Order Confirmation — #${orderRef}`,
        html: customerHtml,
      })
      if (!emailResult.success && emailResult.error) {
        payload.logger?.warn?.(
          `[asaas:notifications] Failed to send customer order confirmation email: ${emailResult.error}`,
        )
      }
    }

    // ── Admin Order Notification Email ──────────────────────────────────────
    const isBookingOrder = args.orderType === 'booking' && Boolean(args.bookingDetails)
    const adminEmailBody = isBookingOrder
      ? `
      <p style="font-size: 16px; color: #2d3748; margin-bottom: 16px;">
        A new appointment booking order <strong>#${escapeHtml(args.reference || args.orderId.slice(-8))}</strong> has been placed by <strong>${escapeHtml(args.customerName || 'Customer')}</strong>.
      </p>
      <div style="background-color: #f8fafc; border-radius: 16px; border: 1px solid #e2e8f0; padding: 20px; margin-bottom: 24px;">
        <div style="margin-bottom: 16px; padding-bottom: 12px; border-bottom: 1px solid #e2e8f0;">
          <span style="font-size: 11px; text-transform: uppercase; color: #718096; font-weight: bold;">Booked Service</span>
          <h3 style="margin: 4px 0 0 0; font-size: 18px; font-weight: 800; color: #1a202c;">${escapeHtml(args.bookingDetails!.serviceName)}</h3>
          ${args.bookingDetails!.serviceDuration ? `<span style="font-size: 13px; color: #718096;">Duration: ${args.bookingDetails!.serviceDuration} minutes</span>` : ''}
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 8px;">
          <tr><td style="padding: 6px 0; color: #718096; font-weight: 600; width: 35%;">Order Reference:</td><td style="padding: 6px 0; color: #1a202c; font-weight: 700; font-family: monospace;">#${escapeHtml(args.reference || args.orderId.slice(-8))}</td></tr>
          ${args.bookingDetails!.reservationId ? `<tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Linked Reservation:</td><td style="padding: 6px 0; color: #4a5568; font-family: monospace;">#${escapeHtml(args.bookingDetails!.reservationId)}</td></tr>` : ''}
          ${args.bookingDetails!.appointmentTime ? `<tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">🗓️ Date &amp; Time:</td><td style="padding: 6px 0; color: #1a202c; font-weight: 700;">${formatDateTime(args.bookingDetails!.appointmentTime)}</td></tr>` : ''}
          ${args.bookingDetails!.specialistName ? `<tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">👨‍⚕️ Specialist / Staff:</td><td style="padding: 6px 0; color: #1a202c; font-weight: 700;">${escapeHtml(args.bookingDetails!.specialistName)}</td></tr>` : ''}
          <tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">👤 Customer:</td><td style="padding: 6px 0; color: #1a202c; font-weight: 600;">${escapeHtml(args.customerName || 'Customer')} ${finalCustomerEmail ? `(&lt;<a href="mailto:${escapeHtml(finalCustomerEmail)}" style="color: #2b6cb0;">${escapeHtml(finalCustomerEmail)}</a>&gt;)` : ''}</td></tr>
          <tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Payment Method:</td><td style="padding: 6px 0; color: #2b6cb0; font-weight: 700;">${escapeHtml((args.paymentMethod || args.paymentGateway || 'Card').toUpperCase())}</td></tr>
          <tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Total Amount:</td><td style="padding: 6px 0; color: #2b6cb0; font-weight: 900; font-size: 16px;">${formatCurrency(args.amount, currency)}</td></tr>
        </table>
      </div>
    `
      : `
      <p style="font-size: 16px; color: #2d3748; margin-bottom: 16px;">
        A new order <strong>#${escapeHtml(orderRef)}</strong> has been placed by <strong>${escapeHtml(customerDisplayName)}</strong>.
      </p>
      <div style="background-color: #f8fafc; border-radius: 16px; border: 1px solid #e2e8f0; padding: 20px; margin-bottom: 20px;">
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr>
            <td style="padding: 6px 0; color: #718096; font-weight: 600; width: 35%;">Order Reference:</td>
            <td style="padding: 6px 0; color: #1a202c; font-weight: 700;">#${escapeHtml(orderRef)}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #718096; font-weight: 600;">Customer Name:</td>
            <td style="padding: 6px 0; color: #1a202c; font-weight: 600;">
              ${escapeHtml(customerDisplayName)} ${finalCustomerEmail ? `(&lt;<a href="mailto:${escapeHtml(finalCustomerEmail)}" style="color: #2b6cb0;">${escapeHtml(finalCustomerEmail)}</a>&gt;)` : ''}
            </td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #718096; font-weight: 600;">Payment Method:</td>
            <td style="padding: 6px 0; color: #2b6cb0; font-weight: 700;">${escapeHtml(paymentMethodDisplay)}</td>
          </tr>
        </table>
      </div>

      ${shippingAddressHtml}

      ${shippingMethodHtml}

      <div style="background-color: #f8fafc; border-radius: 16px; border: 1px solid #e2e8f0; padding: 20px; margin-top: 20px; margin-bottom: 20px;">
        <h4 style="margin: 0 0 14px 0; font-size: 12px; text-transform: uppercase; color: #718096; letter-spacing: 0.5px; font-weight: 700;">
          Order Items
        </h4>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <thead>
            <tr style="border-bottom: 2px solid #cbd5e0; color: #718096; font-size: 11px; text-transform: uppercase;">
              <th style="text-align: left; padding: 8px 6px; width: 60px;">Item</th>
              <th style="text-align: left; padding: 8px 10px;">Details</th>
              <th style="text-align: center; padding: 8px 6px; width: 50px;">Qty</th>
              <th style="text-align: right; padding: 8px 6px; width: 80px;">Total</th>
            </tr>
          </thead>
          <tbody>${itemsRowsHtml}</tbody>
        </table>

        ${totalsHtml}
      </div>

      ${viewOrderButtonHtml}
    `

    const safeData = sanitizeEventArgs(args)
    const customerUserId = await resolveCustomerUserId(payload, args.userId, args.customerEmail)

    await Promise.allSettled([
      notify({
        event: 'TRANSACTION_COMPLETED',
        data: safeData,
        recipients: 'admins',
        channels: ['email', 'realtime', 'alert'],
        payload,
        subject: `New Order: #${orderRef}`,
        content: `Received new order from ${customerDisplayName} for ${formatCurrency(totalPaid, currency)}`,
        emailContent: adminEmailBody,
        cta: {
          url: adminOrderUrl,
          buttonLabel: 'View Order',
        },
        alert: {
          title: `New Order: #${orderRef}`,
          description: `Order received from ${customerDisplayName} (${formatCurrency(totalPaid, currency)})`,
          classification: 'info',
          priority: '4',
          icon: 'ShoppingCart',
          url: `/admin/collections/orders/${args.orderId}`,
          alertType: 'order_placed',
          reference: {
            relationTo: 'orders',
            value: args.orderId,
          },
        },
      }).catch(() => {}),
      dispatchCustomerInAppAlert({
        payload,
        customerUserId,
        event: 'ORDER_PLACED',
        data: safeData,
        subject: `Order Confirmed: #${orderRef}`,
        content: `Your order #${orderRef} (${formatCurrency(totalPaid, currency)}) has been placed.`,
        alert: {
          title: `Order Confirmed: #${orderRef}`,
          description: `Your order of ${formatCurrency(totalPaid, currency)} is confirmed.`,
          classification: 'info',
          priority: '3',
          icon: 'ShoppingCart',
          url: `/my-account/orders?tab=ecommerce&orderId=${args.orderId}&ref=${encodeURIComponent(orderRef)}`,
          alertType: 'order_placed',
          reference: {
            relationTo: 'orders',
            value: args.orderId,
          },
        },
      }),
    ])
  } catch (error) {
    console.error('[asaas:notifications] Failed to send order placed notification:', error)
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. BOOKING CREATED
// ─────────────────────────────────────────────────────────────────────────────

export interface BookingCreatedNotificationArgs {
  bookingId: string
  userId?: string | null
  serviceName: string
  serviceDuration?: number | null
  resourceName?: string | null
  location?: string | null
  customerName?: string | null
  customerEmail?: string | null
  customerPhone?: string | null
  startTime: string
  endTime?: string | null
  amountPaid?: number | null
  remainingBalance?: number | null
  paymentStatus?: string | null
  currency?: string
  notes?: string | null
  isGuest?: boolean
  /** A Payload instance. Required for standalone usage. */
  payload?: Payload
  req?: any
}

export async function notifyBookingCreated(args: BookingCreatedNotificationArgs): Promise<void> {
  const { payload } = args

  if (!payload) {
    console.warn('[asaas:notifications] notifyBookingCreated called without a Payload instance.')
    return
  }

  try {
    const serverUrl = await resolveServerUrl(args.req)
    const currency = (args.currency || 'USD').toUpperCase()
    const formattedSchedule = formatDateTime(args.startTime)
    const paymentStatusLabel =
      args.paymentStatus || (args.amountPaid && args.amountPaid > 0) || (args.remainingBalance && args.remainingBalance > 0)
        ? getBookingPaymentStatusLabel(args.paymentStatus, 'en', {
            amountPaid: args.amountPaid,
            remainingBalance: args.remainingBalance,
          })
        : null

    const emailBody = `
      <p style="font-size: 16px; color: #2d3748; margin-bottom: 16px;">
        Hi <strong>${escapeHtml(args.customerName || 'Valued Client')}</strong>,
      </p>
      <p style="font-size: 15px; color: #4a5568; line-height: 1.6; margin-bottom: 24px;">
        Your appointment has been successfully scheduled and confirmed! We look forward to seeing you.
      </p>
      <div style="background-color: #f8fafc; border-radius: 16px; border: 1px solid #e2e8f0; padding: 20px; margin-bottom: 24px;">
        <div style="margin-bottom: 16px; padding-bottom: 12px; border-bottom: 1px solid #e2e8f0;">
          <span style="font-size: 11px; text-transform: uppercase; color: #718096; font-weight: bold;">Booked Service</span>
          <h3 style="margin: 4px 0 0 0; font-size: 18px; font-weight: 800; color: #1a202c;">${escapeHtml(args.serviceName)}</h3>
          ${args.serviceDuration ? `<span style="font-size: 13px; color: #718096;">Duration: ${args.serviceDuration} minutes</span>` : ''}
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr><td style="padding: 8px 0; color: #718096; font-weight: 600; width: 40%;">🗓️ Date &amp; Time:</td><td style="padding: 8px 0; color: #1a202c; font-weight: 700;">${formattedSchedule}</td></tr>
          ${args.resourceName ? `<tr><td style="padding: 8px 0; color: #718096; font-weight: 600;">👨‍⚕️ Specialist / Staff:</td><td style="padding: 8px 0; color: #1a202c; font-weight: 700;">${escapeHtml(args.resourceName)}</td></tr>` : ''}
          ${args.location ? `<tr><td style="padding: 8px 0; color: #718096; font-weight: 600;">📍 Location:</td><td style="padding: 8px 0; color: #1a202c; font-weight: 600;">${escapeHtml(args.location)}</td></tr>` : ''}
          <tr><td style="padding: 8px 0; color: #718096; font-weight: 600;">🔖 Reservation ID:</td><td style="padding: 8px 0; color: #4a5568; font-family: monospace;">#${args.bookingId}</td></tr>
          ${paymentStatusLabel ? `<tr><td style="padding: 8px 0; color: #718096; font-weight: 600;">💳 Payment Status:</td><td style="padding: 8px 0; color: #1a202c; font-weight: 700;">${escapeHtml(paymentStatusLabel)}</td></tr>` : ''}
          ${args.amountPaid && args.amountPaid > 0 ? `<tr><td style="padding: 8px 0; color: #718096; font-weight: 600;">💳 Amount Paid:</td><td style="padding: 8px 0; color: #38a169; font-weight: 700;">${formatCurrency(args.amountPaid, currency)}</td></tr>` : ''}
          ${args.remainingBalance && args.remainingBalance > 0 ? `<tr><td style="padding: 8px 0; color: #d69e2e; font-weight: 700;">⚠️ Due on Arrival:</td><td style="padding: 8px 0; color: #d69e2e; font-weight: 800;">${formatCurrency(args.remainingBalance, currency)}</td></tr>` : ''}
          ${args.notes ? `<tr><td style="padding: 8px 0; color: #718096; font-weight: 600;">📝 Notes:</td><td style="padding: 8px 0; color: #4a5568;">${escapeHtml(args.notes)}</td></tr>` : ''}
        </table>
      </div>
      ${
        args.isGuest
          ? `
      <div style="margin-top: 24px; padding: 14px 18px; background-color: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid #3182ce; border-radius: 6px; text-align: left;">
        <p style="margin: 0; font-size: 13px; color: #4a5568; line-height: 1.5;">
          If you need to reschedule or cancel your appointment, please contact us directly by replying to this email or by phone.
        </p>
      </div>
      `
          : ''
      }
    `

    const html = await renderEmailTemplate(
      {
        headline: `Booking Confirmed: ${args.serviceName}`,
        content: emailBody,
        cta: args.isGuest
          ? undefined
          : {
              url: `${serverUrl}/my-account/orders?tab=bookings&bookingId=${encodeURIComponent(args.bookingId)}`,
              buttonLabel: 'Manage Your Appointment',
            },
      },
      { payload },
    )

    if (args.customerEmail) {
      const emailResult = await dispatchEmail({
        payload,
        to: args.customerEmail,
        subject: `Appointment Confirmed — ${args.serviceName} on ${formattedSchedule}`,
        html,
      })
      if (!emailResult.success && emailResult.error) {
        payload.logger?.warn?.(
          `[asaas:notifications] Failed to send customer booking confirmation email: ${emailResult.error}`,
        )
      }
    }

    const adminEmailBody = `
      <p style="font-size: 16px; color: #2d3748; margin-bottom: 16px;">
        A new appointment has been booked for <strong>${escapeHtml(args.serviceName)}</strong> by <strong>${escapeHtml(args.customerName || 'Client')}</strong>.
      </p>
      <div style="background-color: #f8fafc; border-radius: 16px; border: 1px solid #e2e8f0; padding: 20px; margin-bottom: 24px;">
        <div style="margin-bottom: 16px; padding-bottom: 12px; border-bottom: 1px solid #e2e8f0;">
          <span style="font-size: 11px; text-transform: uppercase; color: #718096; font-weight: bold;">Booked Service</span>
          <h3 style="margin: 4px 0 0 0; font-size: 18px; font-weight: 800; color: #1a202c;">${escapeHtml(args.serviceName)}</h3>
          ${args.serviceDuration ? `<span style="font-size: 13px; color: #718096;">Duration: ${args.serviceDuration} minutes</span>` : ''}
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr><td style="padding: 8px 0; color: #718096; font-weight: 600; width: 35%;">🗓️ Date &amp; Time:</td><td style="padding: 8px 0; color: #1a202c; font-weight: 700;">${formattedSchedule}</td></tr>
          <tr><td style="padding: 8px 0; color: #718096; font-weight: 600;">👤 Client:</td><td style="padding: 8px 0; color: #1a202c; font-weight: 700;">${escapeHtml(args.customerName || 'Customer')} ${args.customerEmail ? `(&lt;<a href="mailto:${escapeHtml(args.customerEmail)}" style="color: #2b6cb0;">${escapeHtml(args.customerEmail)}</a>&gt;)` : ''}</td></tr>
          ${args.customerPhone ? `<tr><td style="padding: 8px 0; color: #718096; font-weight: 600;">📞 Phone:</td><td style="padding: 8px 0; color: #1a202c;">${escapeHtml(args.customerPhone)}</td></tr>` : ''}
          ${args.resourceName ? `<tr><td style="padding: 8px 0; color: #718096; font-weight: 600;">👨‍⚕️ Specialist / Staff:</td><td style="padding: 8px 0; color: #1a202c; font-weight: 700;">${escapeHtml(args.resourceName)}</td></tr>` : ''}
          ${args.location ? `<tr><td style="padding: 8px 0; color: #718096; font-weight: 600;">📍 Location:</td><td style="padding: 8px 0; color: #1a202c;">${escapeHtml(args.location)}</td></tr>` : ''}
          <tr><td style="padding: 8px 0; color: #718096; font-weight: 600;">🔖 Reservation ID:</td><td style="padding: 8px 0; color: #4a5568; font-family: monospace;">#${args.bookingId}</td></tr>
          ${paymentStatusLabel ? `<tr><td style="padding: 8px 0; color: #718096; font-weight: 600;">💳 Payment Status:</td><td style="padding: 8px 0; color: #1a202c; font-weight: 700;">${escapeHtml(paymentStatusLabel)}</td></tr>` : ''}
          ${args.amountPaid && args.amountPaid > 0 ? `<tr><td style="padding: 8px 0; color: #718096; font-weight: 600;">💳 Amount Paid:</td><td style="padding: 8px 0; color: #38a169; font-weight: 700;">${formatCurrency(args.amountPaid, currency)}</td></tr>` : ''}
          ${args.remainingBalance && args.remainingBalance > 0 ? `<tr><td style="padding: 8px 0; color: #d69e2e; font-weight: 700;">⚠️ Due on Arrival:</td><td style="padding: 8px 0; color: #d69e2e; font-weight: 800;">${formatCurrency(args.remainingBalance, currency)}</td></tr>` : ''}
          ${args.notes ? `<tr><td style="padding: 8px 0; color: #718096; font-weight: 600;">📝 Client Notes:</td><td style="padding: 8px 0; color: #4a5568;">${escapeHtml(args.notes)}</td></tr>` : ''}
        </table>
      </div>
    `

    const safeData = sanitizeEventArgs(args)
    const customerUserId = await resolveCustomerUserId(payload, args.userId, args.customerEmail)

    await Promise.allSettled([
      notify({
        event: 'BOOKING_CREATED',
        data: safeData,
        recipients: 'admins',
        channels: ['email', 'realtime', 'alert'],
        payload,
        subject: `New Booking: ${args.serviceName}`,
        content: `New appointment scheduled by ${args.customerName || 'Client'} for ${args.serviceName} on ${formattedSchedule}`,
        emailContent: adminEmailBody,
        cta: {
          url: `${serverUrl}/admin/collections/reservations/${args.bookingId}`,
          buttonLabel: 'View Reservation in Admin Panel',
        },
        alert: {
          title: `New Booking: ${args.serviceName}`,
          description: `${args.customerName || 'Client'} booked ${args.serviceName} (${formattedSchedule})`,
          classification: 'info',
          priority: '4',
          icon: 'Calendar',
          url: `/admin/collections/reservations/${args.bookingId}`,
          alertType: 'booking_created',
          reference: {
            relationTo: 'reservations',
            value: args.bookingId,
          },
        },
      }).catch(() => {}),
      dispatchCustomerInAppAlert({
        payload,
        customerUserId,
        event: 'BOOKING_CREATED',
        data: safeData,
        subject: `Appointment Confirmed: ${args.serviceName}`,
        content: `Your appointment for ${args.serviceName} is confirmed for ${formattedSchedule}.`,
        alert: {
          title: `Appointment Confirmed: ${args.serviceName}`,
          description: `Scheduled for ${formattedSchedule}`,
          classification: 'info',
          priority: '3',
          icon: 'Calendar',
          url: `/my-account/orders?tab=bookings&bookingId=${args.bookingId}`,
          alertType: 'booking_created',
          reference: {
            relationTo: 'reservations',
            value: args.bookingId,
          },
        },
      }),
    ])
  } catch (error) {
    console.error('[asaas:notifications] Failed to send booking created notification:', error)
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. REFUND OR RETURN RAISED
// ─────────────────────────────────────────────────────────────────────────────

export interface RefundRaisedNotificationArgs {
  refundId: string
  reference?: string | null
  orderReference?: string | null
  userId?: string | null
  customerName?: string | null
  customerEmail: string
  refundType: 'full' | 'partial'
  amount: number
  currency?: string
  reason: string
  customerNotes?: string | null
  returnItems?: Array<{
    title: string
    quantity: number
    returnQuantity: number
    price: number
    reason?: string
  }>
  /** A Payload instance. Required for standalone usage. */
  payload?: Payload
  req?: any
}

export async function notifyRefundRaised(args: RefundRaisedNotificationArgs): Promise<void> {
  const { payload } = args

  if (!payload) {
    console.warn('[asaas:notifications] notifyRefundRaised called without a Payload instance.')
    return
  }

  try {
    const serverUrl = await resolveServerUrl(args.req)
    const currency = (args.currency || 'USD').toUpperCase()

    const itemsHtml = (args.returnItems || [])
      .map(
        (item) => `
        <tr style="border-bottom: 1px solid #edf2f7;">
          <td style="padding: 10px 8px; font-weight: 600; color: #1a202c;">${escapeHtml(item.title)}</td>
          <td style="padding: 10px 8px; text-align: center; color: #4a5568;">Returning ${item.returnQuantity} of ${item.quantity}</td>
          <td style="padding: 10px 8px; text-align: right; font-weight: 700; color: #1a202c;">${formatCurrency(item.price * item.returnQuantity, currency)}</td>
        </tr>`,
      )
      .join('')

    const emailBody = `
      <p style="font-size: 16px; color: #2d3748; margin-bottom: 16px;">
        Hi <strong>${escapeHtml(args.customerName || 'Valued Customer')}</strong>,
      </p>
      <p style="font-size: 15px; color: #4a5568; line-height: 1.6; margin-bottom: 24px;">
        We have received your <strong>${args.refundType === 'full' ? 'Full Order Refund' : 'Product Return &amp; Partial Refund'}</strong> request.
        Our support team is reviewing your request and will process it promptly.
      </p>
      <div style="background-color: #f8fafc; border-radius: 16px; border: 1px solid #e2e8f0; padding: 20px; margin-bottom: 24px;">
        <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 16px;">
          <tr><td style="padding: 6px 0; color: #718096; font-weight: 600; width: 35%;">Reason:</td><td style="padding: 6px 0; color: #1a202c; font-weight: 700;">${escapeHtml(args.reason)}</td></tr>
          ${args.customerNotes ? `<tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Comments:</td><td style="padding: 6px 0; color: #4a5568; white-space: pre-wrap;">${escapeHtml(args.customerNotes)}</td></tr>` : ''}
        </table>
        ${itemsHtml ? `<table style="width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 12px; border-top: 1px solid #e2e8f0;"><tbody>${itemsHtml}</tbody></table>` : ''}
        <div style="margin-top: 16px; padding-top: 12px; border-top: 2px solid #cbd5e0;">
          <span style="font-size: 15px; font-weight: 800; color: #1a202c;">Requested Refund: </span>
          <span style="font-size: 18px; font-weight: 900; color: #2b6cb0;">${formatCurrency(args.amount, currency)}</span>
        </div>
      </div>
    `

    const html = await renderEmailTemplate(
      {
        headline: `Return & Refund Request Received: #${args.reference || args.refundId}`,
        content: emailBody,
        cta: {
          url: `${serverUrl}/my-account/orders?tab=ecommerce&refundId=${encodeURIComponent(args.refundId)}${args.orderReference ? `&ref=${encodeURIComponent(args.orderReference)}` : ''}`,
          buttonLabel: 'Track Return & Refund',
        },
      },
      { payload },
    )

    if (args.customerEmail) {
      const emailResult = await dispatchEmail({
        payload,
        to: args.customerEmail,
        subject: `Return Request Received — #${args.reference || args.refundId}`,
        html,
      })
      if (!emailResult.success && emailResult.error) {
        payload.logger?.warn?.(
          `[asaas:notifications] Failed to send customer refund confirmation email: ${emailResult.error}`,
        )
      }
    }

    const adminEmailBody = `
      <p style="font-size: 16px; color: #2d3748; margin-bottom: 16px;">
        A customer has submitted a <strong>${args.refundType === 'full' ? 'Full Order Refund' : 'Return &amp; Partial Refund'}</strong> request.
      </p>
      <div style="background-color: #f8fafc; border-radius: 16px; border: 1px solid #e2e8f0; padding: 20px; margin-bottom: 24px;">
        <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 16px;">
          <tr><td style="padding: 6px 0; color: #718096; font-weight: 600; width: 35%;">Refund Request ID:</td><td style="padding: 6px 0; color: #1a202c; font-weight: 700;">#${escapeHtml(args.reference || args.refundId)}</td></tr>
          ${args.orderReference ? `<tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Original Order:</td><td style="padding: 6px 0; color: #1a202c; font-weight: 700;">#${escapeHtml(args.orderReference)}</td></tr>` : ''}
          <tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Customer:</td><td style="padding: 6px 0; color: #1a202c; font-weight: 600;">${escapeHtml(args.customerName || 'Customer')} ${args.customerEmail ? `(&lt;<a href="mailto:${escapeHtml(args.customerEmail)}" style="color: #2b6cb0;">${escapeHtml(args.customerEmail)}</a>&gt;)` : ''}</td></tr>
          <tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Requested Amount:</td><td style="padding: 6px 0; color: #2b6cb0; font-weight: 900; font-size: 16px;">${formatCurrency(args.amount, currency)}</td></tr>
          <tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Reason:</td><td style="padding: 6px 0; color: #1a202c; font-weight: 700;">${escapeHtml(args.reason)}</td></tr>
          ${args.customerNotes ? `<tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Customer Explanation:</td><td style="padding: 6px 0; color: #4a5568; white-space: pre-wrap;">${escapeHtml(args.customerNotes)}</td></tr>` : ''}
        </table>
        ${itemsHtml ? `<table style="width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 12px; border-top: 1px solid #e2e8f0;"><tbody>${itemsHtml}</tbody></table>` : ''}
      </div>
    `

    const safeData = sanitizeEventArgs(args)
    const customerUserId = await resolveCustomerUserId(payload, args.userId, args.customerEmail)

    await Promise.allSettled([
      notify({
        event: 'REFUND_RAISED',
        data: safeData,
        recipients: 'admins',
        channels: ['email', 'realtime', 'alert'],
        payload,
        subject: `Refund Request: #${args.reference || args.refundId}`,
        content: `${args.customerName || 'Customer'} requested a ${args.refundType} refund of ${formatCurrency(args.amount, currency)} (${args.reason})`,
        emailContent: adminEmailBody,
        cta: {
          url: `${serverUrl}/admin/collections/refunds/${args.refundId}`,
          buttonLabel: 'Review Refund Request in Admin Panel',
        },
        alert: {
          title: `Refund Requested: #${args.reference || args.refundId}`,
          description: `${args.customerName || 'Customer'} requested refund of ${formatCurrency(args.amount, currency)}`,
          classification: 'warning',
          priority: '4',
          icon: 'AlertTriangle',
          url: `/admin/collections/refunds/${args.refundId}`,
          alertType: 'refund_raised',
          reference: {
            relationTo: 'refunds',
            value: args.refundId,
          },
        },
      }).catch(() => {}),
      dispatchCustomerInAppAlert({
        payload,
        customerUserId,
        event: 'REFUND_RAISED',
        data: safeData,
        subject: `Refund Request Received: #${args.reference || args.refundId}`,
        content: `We received your refund request for ${formatCurrency(args.amount, currency)}.`,
        alert: {
          title: `Refund Request Received: #${args.reference || args.refundId}`,
          description: `Requested refund of ${formatCurrency(args.amount, currency)}`,
          classification: 'info',
          priority: '3',
          icon: 'AlertTriangle',
          url: `/my-account/orders?tab=ecommerce&refundId=${args.refundId}`,
          alertType: 'refund_raised',
          reference: {
            relationTo: 'refunds',
            value: args.refundId,
          },
        },
      }),
    ])
  } catch (error) {
    console.error('[asaas:notifications] Failed to send refund raised notification:', error)
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 3b. REFUND ISSUED / PROCESSED
// ─────────────────────────────────────────────────────────────────────────────

export interface RefundIssuedNotificationArgs {
  refundId: string
  reference?: string | null
  orderReference?: string | null
  transactionId?: string | null
  userId?: string | null
  customerName?: string | null
  customerEmail?: string | null
  amount: number
  currency?: string
  refundType?: 'full' | 'partial'
  reason?: string | null
  /** A Payload instance. Required for standalone usage. */
  payload?: Payload
  req?: any
}

export async function notifyRefundIssued(args: RefundIssuedNotificationArgs): Promise<void> {
  const { payload } = args

  if (!payload) {
    console.warn('[asaas:notifications] notifyRefundIssued called without a Payload instance.')
    return
  }

  try {
    const serverUrl = await resolveServerUrl(args.req)
    const currency = (args.currency || 'USD').toUpperCase()
    const refundRef = args.reference || args.refundId.slice(-8)

    const emailBody = `
      <p style="font-size: 16px; color: #2d3748; margin-bottom: 16px;">
        Hi <strong>${escapeHtml(args.customerName || 'Valued Customer')}</strong>,
      </p>
      <p style="font-size: 15px; color: #4a5568; line-height: 1.6; margin-bottom: 24px;">
        Your refund of <strong>${formatCurrency(args.amount, currency)}</strong> has been processed successfully.
        It may take 3-5 business days for the funds to reflect in your account.
      </p>
      <div style="background-color: #f8fafc; border-radius: 16px; border: 1px solid #e2e8f0; padding: 20px; margin-bottom: 24px;">
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr><td style="padding: 6px 0; color: #718096; font-weight: 600; width: 35%;">Refund Reference:</td><td style="padding: 6px 0; color: #1a202c; font-weight: 700;">#${refundRef}</td></tr>
          ${args.orderReference ? `<tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Original Order:</td><td style="padding: 6px 0; color: #1a202c; font-weight: 700;">#${args.orderReference}</td></tr>` : ''}
          <tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Refunded Amount:</td><td style="padding: 6px 0; color: #2b6cb0; font-weight: 900; font-size: 16px;">${formatCurrency(args.amount, currency)}</td></tr>
          ${args.reason ? `<tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Reason:</td><td style="padding: 6px 0; color: #4a5568;">${escapeHtml(args.reason)}</td></tr>` : ''}
        </table>
      </div>
    `

    const html = await renderEmailTemplate(
      {
        headline: `Refund Processed: #${refundRef}`,
        content: emailBody,
        cta: {
          url: `${serverUrl}/my-account/orders?tab=ecommerce&refundId=${encodeURIComponent(args.refundId)}${args.orderReference ? `&ref=${encodeURIComponent(args.orderReference)}` : ''}`,
          buttonLabel: 'View Refund in Account',
        },
      },
      { payload },
    )

    if (args.customerEmail) {
      const emailResult = await dispatchEmail({
        payload,
        to: args.customerEmail,
        subject: `Refund Processed — #${refundRef}`,
        html,
      })
      if (!emailResult.success && emailResult.error) {
        payload.logger?.warn?.(
          `[asaas:notifications] Failed to send customer refund confirmation email: ${emailResult.error}`,
        )
      }
    }

    const adminEmailBody = `
      <p style="font-size: 16px; color: #2d3748; margin-bottom: 16px;">
        A refund of <strong>${formatCurrency(args.amount, currency)}</strong> has been processed for <strong>${escapeHtml(args.customerName || 'Customer')}</strong>.
      </p>
      <div style="background-color: #f8fafc; border-radius: 16px; border: 1px solid #e2e8f0; padding: 20px; margin-bottom: 24px;">
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr><td style="padding: 6px 0; color: #718096; font-weight: 600; width: 35%;">Refund Reference:</td><td style="padding: 6px 0; color: #1a202c; font-weight: 700;">#${escapeHtml(refundRef)}</td></tr>
          ${args.orderReference ? `<tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Original Order:</td><td style="padding: 6px 0; color: #1a202c; font-weight: 700;">#${escapeHtml(args.orderReference)}</td></tr>` : ''}
          <tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Customer:</td><td style="padding: 6px 0; color: #1a202c; font-weight: 600;">${escapeHtml(args.customerName || 'Customer')} ${args.customerEmail ? `(&lt;<a href="mailto:${escapeHtml(args.customerEmail)}" style="color: #2b6cb0;">${escapeHtml(args.customerEmail)}</a>&gt;)` : ''}</td></tr>
          <tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Refunded Amount:</td><td style="padding: 6px 0; color: #2b6cb0; font-weight: 900; font-size: 16px;">${formatCurrency(args.amount, currency)}</td></tr>
          ${args.reason ? `<tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Reason:</td><td style="padding: 6px 0; color: #4a5568;">${escapeHtml(args.reason)}</td></tr>` : ''}
          ${args.refundType ? `<tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Refund Type:</td><td style="padding: 6px 0; color: #4a5568; text-transform: uppercase;">${escapeHtml(args.refundType)}</td></tr>` : ''}
        </table>
      </div>
    `

    const safeData = sanitizeEventArgs(args)
    const customerUserId = await resolveCustomerUserId(payload, args.userId, args.customerEmail)

    await Promise.allSettled([
      notify({
        event: 'REFUND_PROCESSED',
        data: safeData,
        recipients: 'admins',
        channels: ['email', 'realtime', 'alert'],
        payload,
        subject: `Refund Issued: #${refundRef}`,
        content: `Refund of ${formatCurrency(args.amount, currency)} issued to ${args.customerName || 'Customer'}`,
        emailContent: adminEmailBody,
        cta: {
          url: `${serverUrl}/admin/collections/refunds/${args.refundId}`,
          buttonLabel: 'View Refund in Admin Panel',
        },
        alert: {
          title: `Refund Issued: #${refundRef}`,
          description: `Refund of ${formatCurrency(args.amount, currency)} issued (${args.customerName || 'Customer'})`,
          classification: 'warning',
          priority: '4',
          icon: 'RotateCcw',
          url: `/admin/collections/refunds/${args.refundId}`,
          alertType: 'refund_issued',
          reference: {
            relationTo: 'refunds',
            value: args.refundId,
          },
        },
      }).catch(() => {}),
      dispatchCustomerInAppAlert({
        payload,
        customerUserId,
        event: 'REFUND_PROCESSED',
        data: safeData,
        subject: `Refund Processed: #${refundRef}`,
        content: `Your refund of ${formatCurrency(args.amount, currency)} has been processed.`,
        alert: {
          title: `Refund Processed: #${refundRef}`,
          description: `Refund of ${formatCurrency(args.amount, currency)} has been issued.`,
          classification: 'info',
          priority: '3',
          icon: 'RotateCcw',
          url: `/my-account/orders?tab=ecommerce&refundId=${args.refundId}`,
          alertType: 'refund_issued',
          reference: {
            relationTo: 'refunds',
            value: args.refundId,
          },
        },
      }),
    ])
  } catch (error) {
    console.error('[asaas:notifications] Failed to send refund issued notification:', error)
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. BOOKING RESCHEDULED
// ─────────────────────────────────────────────────────────────────────────────

export interface BookingRescheduledNotificationArgs {
  bookingId: string
  userId?: string | null
  serviceName: string
  resourceName?: string | null
  customerName?: string | null
  customerEmail?: string | null
  previousStartTime?: string | null
  newStartTime: string
  notes?: string | null
  /** A Payload instance. Required for standalone usage. */
  payload?: Payload
  req?: any
}

export async function notifyBookingRescheduled(
  args: BookingRescheduledNotificationArgs,
): Promise<void> {
  const { payload } = args

  if (!payload) {
    console.warn(
      '[asaas:notifications] notifyBookingRescheduled called without a Payload instance.',
    )
    return
  }

  try {
    const serverUrl = await resolveServerUrl(args.req)
    const formattedNewDate = formatDateTime(args.newStartTime)
    const formattedOldDate = args.previousStartTime
      ? formatDateTime(args.previousStartTime)
      : 'Previous slot'

    const emailBody = `
      <p style="font-size: 16px; color: #2d3748; margin-bottom: 16px;">
        Hi <strong>${escapeHtml(args.customerName || 'Valued Client')}</strong>,
      </p>
      <p style="font-size: 15px; color: #4a5568; line-height: 1.6; margin-bottom: 24px;">
        Your appointment for <strong>${escapeHtml(args.serviceName)}</strong> has been successfully rescheduled.
      </p>
      <div style="background-color: #f8fafc; border-radius: 16px; border: 1px solid #e2e8f0; padding: 20px; margin-bottom: 24px;">
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr><td style="padding: 8px 0; color: #718096; font-weight: 600; width: 35%;">Service:</td><td style="padding: 8px 0; color: #1a202c; font-weight: 800;">${escapeHtml(args.serviceName)}</td></tr>
          <tr><td style="padding: 8px 0; color: #e53e3e; font-weight: 600;">Previous Time:</td><td style="padding: 8px 0; color: #718096; text-decoration: line-through;">${formattedOldDate}</td></tr>
          <tr style="background-color: #ebf8ff;"><td style="padding: 10px 8px; color: #2b6cb0; font-weight: 800;">✨ New Time:</td><td style="padding: 10px 8px; color: #2b6cb0; font-weight: 900; font-size: 15px;">${formattedNewDate}</td></tr>
          ${args.resourceName ? `<tr><td style="padding: 8px 0; color: #718096; font-weight: 600;">👨‍⚕️ Specialist:</td><td style="padding: 8px 0; color: #1a202c; font-weight: 700;">${escapeHtml(args.resourceName)}</td></tr>` : ''}
          <tr><td style="padding: 8px 0; color: #718096; font-weight: 600;">Reservation ID:</td><td style="padding: 8px 0; color: #4a5568; font-family: monospace;">#${args.bookingId}</td></tr>
        </table>
      </div>
    `

    const html = await renderEmailTemplate(
      {
        headline: `Appointment Rescheduled: ${args.serviceName}`,
        content: emailBody,
        cta: {
          url: `${serverUrl}/my-account/orders?tab=bookings&bookingId=${encodeURIComponent(args.bookingId)}&rescheduled=true`,
          buttonLabel: 'View Updated Appointment',
        },
      },
      { payload },
    )

    if (args.customerEmail) {
      const emailResult = await dispatchEmail({
        payload,
        to: args.customerEmail,
        subject: `Appointment Rescheduled — ${args.serviceName} on ${formattedNewDate}`,
        html,
      })
      if (!emailResult.success && emailResult.error) {
        payload.logger?.warn?.(
          `[asaas:notifications] Failed to send customer reschedule email: ${emailResult.error}`,
        )
      }
    }

    const safeData = sanitizeEventArgs(args)
    const customerUserId = await resolveCustomerUserId(payload, args.userId, args.customerEmail)

    await Promise.allSettled([
      notify({
        event: 'BOOKING_RESCHEDULED',
        data: safeData,
        recipients: 'admins',
        channels: ['email', 'realtime', 'alert'],
        payload,
        subject: `Appointment Rescheduled: ${args.serviceName}`,
        content: `${args.customerName || 'Client'} rescheduled appointment for ${args.serviceName} to ${formattedNewDate}`,
        alert: {
          title: `Booking Rescheduled: ${args.serviceName}`,
          description: `New time: ${formattedNewDate} (${args.customerName || 'Client'})`,
          classification: 'info',
          priority: '3',
          icon: 'Clock',
          url: `/admin/collections/reservations/${args.bookingId}`,
          alertType: 'booking_rescheduled',
          reference: {
            relationTo: 'reservations',
            value: args.bookingId,
          },
        },
      }).catch(() => {}),
      dispatchCustomerInAppAlert({
        payload,
        customerUserId,
        event: 'BOOKING_RESCHEDULED',
        data: safeData,
        subject: `Appointment Rescheduled: ${args.serviceName}`,
        content: `Your appointment for ${args.serviceName} has been moved to ${formattedNewDate}.`,
        alert: {
          title: `Appointment Rescheduled: ${args.serviceName}`,
          description: `New date & time: ${formattedNewDate}`,
          classification: 'info',
          priority: '3',
          icon: 'Clock',
          url: `/my-account/orders?tab=bookings&bookingId=${args.bookingId}&rescheduled=true`,
          alertType: 'booking_rescheduled',
          reference: {
            relationTo: 'reservations',
            value: args.bookingId,
          },
        },
      }),
    ])
  } catch (error) {
    console.error('[asaas:notifications] Failed to send booking rescheduled notification:', error)
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. BOOKING CANCELLED
// ─────────────────────────────────────────────────────────────────────────────

export interface BookingCancelledNotificationArgs {
  bookingId: string
  userId?: string | null
  serviceName: string
  customerName?: string | null
  customerEmail?: string | null
  startTime?: string | null
  reason?: string | null
  /** A Payload instance. Required for standalone usage. */
  payload?: Payload
  req?: any
}

export async function notifyBookingCancelled(
  args: BookingCancelledNotificationArgs,
): Promise<void> {
  const { payload } = args

  if (!payload) {
    console.warn('[asaas:notifications] notifyBookingCancelled called without a Payload instance.')
    return
  }

  try {
    const serverUrl = await resolveServerUrl(args.req)
    const formattedDate = formatDateTime(args.startTime)

    const emailBody = `
      <p style="font-size: 16px; color: #2d3748; margin-bottom: 16px;">
        Hi <strong>${escapeHtml(args.customerName || 'Valued Client')}</strong>,
      </p>
      <p style="font-size: 15px; color: #4a5568; line-height: 1.6; margin-bottom: 24px;">
        Your appointment for <strong>${escapeHtml(args.serviceName)}</strong> has been cancelled as requested.
      </p>
      <div style="background-color: #fff5f5; border-radius: 16px; border: 1px solid #feb2b2; padding: 20px; margin-bottom: 24px;">
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr><td style="padding: 6px 0; color: #718096; font-weight: 600; width: 35%;">Service:</td><td style="padding: 6px 0; color: #1a202c; font-weight: 800;">${escapeHtml(args.serviceName)}</td></tr>
          <tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Cancelled Slot:</td><td style="padding: 6px 0; color: #e53e3e; font-weight: 700;">${formattedDate}</td></tr>
          <tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Reservation ID:</td><td style="padding: 8px 0; color: #4a5568; font-family: monospace;">#${args.bookingId}</td></tr>
          ${args.reason ? `<tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Reason:</td><td style="padding: 6px 0; color: #4a5568;">${escapeHtml(args.reason)}</td></tr>` : ''}
        </table>
      </div>
    `

    const html = await renderEmailTemplate(
      {
        headline: `Appointment Cancelled: ${args.serviceName}`,
        content: emailBody,
        cta: {
          url: `${serverUrl}/booking?service=${encodeURIComponent(args.serviceName)}&cancelledId=${encodeURIComponent(args.bookingId)}`,
          buttonLabel: 'Book New Appointment',
        },
      },
      { payload },
    )

    if (args.customerEmail) {
      const emailResult = await dispatchEmail({
        payload,
        to: args.customerEmail,
        subject: `Appointment Cancelled — ${args.serviceName}`,
        html,
      })
      if (!emailResult.success && emailResult.error) {
        payload.logger?.warn?.(
          `[asaas:notifications] Failed to send customer booking cancellation email: ${emailResult.error}`,
        )
      }
    }

    const safeData = sanitizeEventArgs(args)
    const customerUserId = await resolveCustomerUserId(payload, args.userId, args.customerEmail)

    await Promise.allSettled([
      notify({
        event: 'BOOKING_CANCELLED',
        data: safeData,
        recipients: 'admins',
        channels: ['email', 'realtime', 'alert'],
        payload,
        subject: `Appointment Cancelled: ${args.serviceName}`,
        content: `Appointment for ${args.serviceName} on ${formattedDate} was cancelled${args.reason ? `: ${args.reason}` : ''}`,
        alert: {
          title: `Booking Cancelled: ${args.serviceName}`,
          description: `Cancelled appointment on ${formattedDate} (${args.customerName || 'Client'})`,
          classification: 'danger',
          priority: '4',
          icon: 'CalendarX',
          url: `/admin/collections/reservations/${args.bookingId}`,
          alertType: 'booking_cancelled',
          reference: {
            relationTo: 'reservations',
            value: args.bookingId,
          },
        },
      }).catch(() => {}),
      dispatchCustomerInAppAlert({
        payload,
        customerUserId,
        event: 'BOOKING_CANCELLED',
        data: safeData,
        subject: `Appointment Cancelled: ${args.serviceName}`,
        content: `Your appointment for ${args.serviceName} on ${formattedDate} was cancelled.`,
        alert: {
          title: `Appointment Cancelled: ${args.serviceName}`,
          description: `Cancelled appointment on ${formattedDate}`,
          classification: 'warning',
          priority: '3',
          icon: 'CalendarX',
          url: `/my-account/orders?tab=bookings&bookingId=${args.bookingId}`,
          alertType: 'booking_cancelled',
          reference: {
            relationTo: 'reservations',
            value: args.bookingId,
          },
        },
      }),
    ])
  } catch (error) {
    console.error('[asaas:notifications] Failed to send booking cancelled notification:', error)
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. PASSWORD CHANGED
// ─────────────────────────────────────────────────────────────────────────────

export interface PasswordChangedNotificationArgs {
  userId: string
  userName?: string | null
  userEmail: string
  changedAt?: string | Date | null
  /** A Payload instance. Required for standalone usage. */
  payload?: Payload
  req?: any
}

export async function notifyPasswordChanged(args: PasswordChangedNotificationArgs): Promise<void> {
  const { payload } = args

  if (!payload) {
    console.warn('[asaas:notifications] notifyPasswordChanged called without a Payload instance.')
    return
  }

  if (!args.userEmail || args.userEmail.endsWith('@temp-phone-auth.com')) {
    return
  }

  try {
    const serverUrl = await resolveServerUrl(args.req)
    const formattedDate = formatDateTime(
      args.changedAt ? String(args.changedAt) : new Date().toISOString(),
    )

    const emailBody = `
      <p style="font-size: 16px; color: #2d3748; margin-bottom: 16px;">
        Hi <strong>${escapeHtml(args.userName || 'there')}</strong>,
      </p>
      <p style="font-size: 15px; color: #4a5568; line-height: 1.6; margin-bottom: 24px;">
        This is a confirmation that the password for your account has been successfully changed on <strong>${formattedDate}</strong>.
      </p>
      <div style="background-color: #f8fafc; border-radius: 16px; border: 1px solid #e2e8f0; padding: 20px; margin-bottom: 24px;">
        <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 16px;">
          <tr><td style="padding: 6px 0; color: #718096; font-weight: 600; width: 35%;">Account Email:</td><td style="padding: 6px 0; color: #1a202c; font-weight: 700;">${escapeHtml(args.userEmail)}</td></tr>
          <tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Status:</td><td style="padding: 6px 0; color: #38a169; font-weight: 700;">Password Changed Successfully</td></tr>
          <tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Date &amp; Time:</td><td style="padding: 6px 0; color: #718096;">${formattedDate}</td></tr>
        </table>
        <div style="padding: 12px 16px; background-color: #fffaf0; border-radius: 8px; border: 1px solid #feebc8; color: #c05621; font-size: 13px; line-height: 1.5;">
          <strong>Did not make this change?</strong> If you did not change your password, please reset your password immediately or contact our support team to secure your account.
        </div>
      </div>
    `

    const html = await renderEmailTemplate(
      {
        headline: 'Password Changed Successfully',
        content: emailBody,
        cta: {
          url: `${serverUrl}/my-account?section=security&updated=password`,
          buttonLabel: 'Go to Security Settings',
        },
      },
      { payload },
    )

    const emailResult = await dispatchEmail({
      payload,
      to: args.userEmail,
      subject: 'Security Notice: Your password was changed successfully',
      html,
    })
    if (!emailResult.success && emailResult.error) {
      payload.logger?.warn?.(
        `[asaas:notifications] Failed to send password changed email to ${args.userEmail}: ${emailResult.error}`,
      )
    }

    // Log the security event in user notifications / in-app alert + realtime + database
    await notify({
      event: 'PASSWORD-RESET-SUCCESS',
      data: sanitizeEventArgs(args),
      recipients: [args.userId],
      channels: ['database', 'alert', 'realtime'],
      payload,
      critical: true,
      subject: 'Password Changed',
      content: 'Your password was changed successfully.',
      alert: {
        title: 'Password Changed',
        description: 'Your account password was successfully updated.',
        classification: 'info',
        priority: '3',
        icon: 'Key',
        url: '/my-account?section=security',
        alertType: 'password_changed',
      },
    }).catch(() => {})
  } catch (error) {
    console.error('[asaas:notifications] Failed to send password changed notification:', error)
  }
}
