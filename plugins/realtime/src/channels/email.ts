import type { Payload } from 'payload'
import { recordManagedChannelOutcome } from '../services/managedQuota'
import { renderEmailTemplate, resolveBrandIdentity } from '../templates/compiler'
import type { RenderEmailTemplateOptions } from '../templates/types'
import { logChannelError, logChannelWarning } from '../utils/logger'
import { readNotificationSettings } from '../utils/settings'

export interface DispatchEmailArgs {
  payload: Payload
  to: string
  subject: string
  html?: string
  from?: string
  replyTo?: string
  templateOptions?: RenderEmailTemplateOptions
}

export interface DispatchEmailResult {
  success: boolean
  provider?: 'payload' | 'resend' | 'apprise' | 'saas'
  messageId?: string
  error?: string
}

async function sendViaResend(args: {
  apiKey: string
  from: string
  to: string
  subject: string
  html: string
  replyTo?: string
}): Promise<{ ok: boolean; id?: string; error?: string }> {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${args.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: args.from,
      to: [args.to],
      subject: args.subject,
      html: args.html,
      ...(args.replyTo ? { reply_to: args.replyTo } : {}),
    }),
    signal: AbortSignal.timeout(8000),
  })

  if (!response.ok) {
    const errText = await response.text().catch(() => '')
    return {
      ok: false,
      error: `Resend API error ${response.status}: ${errText || response.statusText}`,
    }
  }

  const data = (await response.json().catch(() => ({}))) as { id?: string }
  return { ok: true, id: data?.id }
}

export async function dispatchEmail(args: DispatchEmailArgs): Promise<DispatchEmailResult> {
  const { payload, to, subject, templateOptions } = args

  if (!to) {
    logChannelWarning(
      payload,
      'email',
      'Skipped email dispatch because recipient email is missing.',
      {
        subject,
      },
    )
    return { success: false, error: 'Recipient email is missing' }
  }

  try {
    const { settings, pluginConfig } = await readNotificationSettings(payload)

    if (pluginConfig.channels.email === false) {
      logChannelWarning(payload, 'email', 'Email channel is disabled in plugin options.', {
        to,
        subject,
      })
      return { success: false, error: 'Email channel disabled' }
    }

    if (settings && settings.enabled === false) {
      logChannelWarning(
        payload,
        'email',
        'Notifications are globally disabled in NotificationSettings.',
        {
          to,
          subject,
        },
      )
      return { success: false, error: 'Notifications globally disabled' }
    }

    if (settings && settings.emailEnabled === false) {
      logChannelWarning(payload, 'email', 'Email channel is disabled in NotificationSettings.', {
        to,
        subject,
      })
      return { success: false, error: 'Email channel disabled in settings' }
    }

    const html =
      args.html ||
      (templateOptions
        ? await renderEmailTemplate(templateOptions, { payload })
        : `<p>${subject}</p>`)

    const brand = await resolveBrandIdentity(payload, { settings }).catch(() => ({}) as any)
    const configuredFromAddress =
      args.from ||
      settings?.emailFromAddress ||
      brand?.contactEmail ||
      process.env.SMTP_FROM_EMAIL ||
      process.env.EMAIL_FROM
    const configuredFromName = settings?.emailFromName || settings?.senderName || brand?.name
    const fromHeader =
      configuredFromAddress && configuredFromName
        ? `${configuredFromName} <${configuredFromAddress}>`
        : configuredFromAddress
    const replyTo = args.replyTo || settings?.emailReplyTo

    const resendApiKey = settings?.resendApiKey || process.env.RESEND_API_KEY
    const hasPayloadEmail = typeof (payload as any)?.sendEmail === 'function'
    const preferredProvider =
      settings?.emailProvider || (hasPayloadEmail ? 'payload' : resendApiKey ? 'resend' : 'payload')

    if (preferredProvider === 'saas' && settings?.mode === 'saas' && settings?.saasApiKey) {
      const { dispatchViaSaasGateway } = await import('../dispatcher/saasGateway')
      const saasRes = await dispatchViaSaasGateway({
        payload,
        settings,
        event: subject,
        channels: ['email'],
        recipients: { email: to },
        subject,
        content: html,
        brand,
      })
      if (!saasRes.success) {
        return { success: false, provider: 'saas', error: saasRes.error }
      }
      return { success: true, provider: 'saas' }
    }

    const recordEmailOutcome = async (ok: boolean) => {
      if (settings?.mode === 'saas' && settings?.saasApiKey) {
        await recordManagedChannelOutcome({
          settings,
          channel: 'email',
          sent: 1,
          delivered: ok ? 1 : 0,
          failed: ok ? 0 : 1,
          alsoUpdateHistory: true,
        })
      }
    }

    if (
      preferredProvider === 'resend' ||
      (preferredProvider === 'payload' && !hasPayloadEmail && resendApiKey)
    ) {
      if (!resendApiKey) {
        logChannelWarning(
          payload,
          'email',
          'Resend email provider selected, but resendApiKey / RESEND_API_KEY is missing.',
          { to, subject },
        )
        return { success: false, error: 'Resend API key missing' }
      }

      const effectiveFrom =
        fromHeader ||
        (configuredFromName
          ? `${configuredFromName} <notifications@example.com>`
          : 'notifications@example.com')

      const resendRes = await sendViaResend({
        apiKey: resendApiKey,
        from: effectiveFrom,
        to,
        subject,
        html,
        replyTo,
      })

      if (!resendRes.ok) {
        logChannelWarning(payload, 'email', resendRes.error || 'Resend dispatch failed', {
          to,
          subject,
        })
        await recordEmailOutcome(false)
        return { success: false, provider: 'resend', error: resendRes.error }
      }

      await recordEmailOutcome(true)
      return { success: true, provider: 'resend', messageId: resendRes.id }
    }

    if (preferredProvider === 'apprise' && (settings?.appriseUrl || process.env.APPRISE_URL)) {
      const { dispatchApprise } = await import('./apprise')
      const appriseRes = await dispatchApprise({
        payload,
        title: subject,
        body: html,
        tags: 'email',
        format: 'html',
      })
      await recordEmailOutcome(appriseRes.success)
      return { success: appriseRes.success, provider: 'apprise', error: appriseRes.error }
    }

    if (!hasPayloadEmail) {
      logChannelWarning(
        payload,
        'email',
        'Payload email adapter is not configured and no Resend/Apprise/SaaS email provider is active.',
        { to, subject },
      )
      return { success: false, error: 'Email adapter not configured' }
    }

    const explicitFromHeader =
      (args.from || settings?.emailFromAddress) && configuredFromName
        ? `${configuredFromName} <${args.from || settings?.emailFromAddress}>`
        : args.from || settings?.emailFromAddress

    try {
      const result = await payload.sendEmail({
        to,
        subject,
        html,
        ...(explicitFromHeader ? { from: explicitFromHeader } : {}),
        ...(replyTo ? { replyTo } : {}),
      })

      await recordEmailOutcome(true)
      return {
        success: true,
        provider: 'payload',
        messageId:
          typeof result === 'object' && result !== null && 'messageId' in result
            ? (result as any).messageId
            : undefined,
      }
    } catch (sendErr) {
      await recordEmailOutcome(false)
      throw sendErr
    }
  } catch (err: unknown) {
    const errorMsg = logChannelError(payload, 'email', 'Email dispatch failed', err, {
      to,
      subject,
    })
    return { success: false, error: errorMsg }
  }
}
