import type { Payload } from 'payload'
import { recordManagedChannelOutcome } from '../services/managedQuota'
import { logChannelError, logChannelWarning } from '../utils/logger'
import { readNotificationSettings } from '../utils/settings'

export interface DispatchSmsArgs {
  payload: Payload
  to: string
  body: string
}

export interface DispatchSmsResult {
  success: boolean
  provider?: 'twilio' | 'telnyx' | 'payload' | 'apprise' | 'saas'
  sid?: string
  error?: string
}

async function sendViaTelnyx(args: {
  apiKey: string
  fromNumber: string
  to: string
  body: string
}): Promise<{ ok: boolean; sid?: string; error?: string }> {
  const response = await fetch('https://api.telnyx.com/v2/messages', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${args.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: args.fromNumber,
      to: args.to,
      text: args.body,
    }),
    signal: AbortSignal.timeout(8000),
  })

  if (!response.ok) {
    const errText = await response.text().catch(() => '')
    return {
      ok: false,
      error: `Telnyx API error ${response.status}: ${errText || response.statusText}`,
    }
  }

  const data = (await response.json().catch(() => ({}))) as { data?: { id?: string } }
  return { ok: true, sid: data?.data?.id }
}

async function sendViaTwilio(args: {
  accountSid: string
  authToken: string
  fromNumber: string
  to: string
  body: string
}): Promise<{ ok: boolean; sid?: string; error?: string }> {
  const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(args.accountSid)}/Messages.json`
  const params = new URLSearchParams({
    From: args.fromNumber,
    To: args.to,
    Body: args.body,
  })
  const authHeader = Buffer.from(`${args.accountSid}:${args.authToken}`).toString('base64')

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${authHeader}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
    signal: AbortSignal.timeout(8000),
  })

  if (!response.ok) {
    const errText = await response.text().catch(() => '')
    return {
      ok: false,
      error: `Twilio API error ${response.status}: ${errText || response.statusText}`,
    }
  }

  const data = (await response.json().catch(() => ({}))) as { sid?: string }
  return { ok: true, sid: data?.sid }
}

export async function dispatchSMS(args: DispatchSmsArgs): Promise<DispatchSmsResult> {
  const { payload, to, body } = args

  if (!to || !body) {
    logChannelWarning(payload, 'sms', 'Skipped SMS dispatch because phone number or message body is missing.')
    return { success: false, error: 'Recipient phone or body is missing' }
  }

  try {
    const { settings, pluginConfig } = await readNotificationSettings(payload)

    if (pluginConfig.channels.sms === false) {
      logChannelWarning(payload, 'sms', 'SMS channel is disabled in plugin options.', { to })
      return { success: false, error: 'SMS channel disabled' }
    }

    if (settings && settings.enabled === false) {
      logChannelWarning(payload, 'sms', 'Notifications are globally disabled in NotificationSettings.', { to })
      return { success: false, error: 'Notifications globally disabled' }
    }

    if (settings && settings.smsEnabled === false) {
      logChannelWarning(payload, 'sms', 'SMS channel is disabled in NotificationSettings.', { to })
      return { success: false, error: 'SMS channel disabled in settings' }
    }

    const smsPayload = payload as typeof payload & {
      sendSMS?: (args: { to: string; body: string }) => Promise<unknown>
    }

    const twilioSid = settings?.twilioAccountSid || process.env.TWILIO_ACCOUNT_SID
    const twilioToken = settings?.twilioAuthToken || process.env.TWILIO_AUTH_TOKEN
    const twilioFrom = settings?.twilioFromNumber || process.env.TWILIO_FROM_NUMBER
    const hasTwilio = Boolean(twilioSid && twilioToken && twilioFrom)

    const telnyxApiKey = settings?.telnyxApiKey || process.env.TELNYX_API_KEY
    const telnyxFrom = settings?.telnyxFromNumber || process.env.TELNYX_FROM_NUMBER
    const hasTelnyx = Boolean(telnyxApiKey && telnyxFrom)

    const preferredProvider =
      settings?.smsProvider ||
      (typeof smsPayload?.sendSMS === 'function'
        ? 'payload'
        : hasTwilio
          ? 'twilio'
          : hasTelnyx
            ? 'telnyx'
            : 'payload')

    if (preferredProvider === 'saas' && settings?.mode === 'saas' && settings?.saasApiKey) {
      const { dispatchViaSaasGateway } = await import('../dispatcher/saasGateway')
      const saasRes = await dispatchViaSaasGateway({
        payload,
        settings,
        event: 'sms.direct',
        channels: ['sms'],
        recipients: { phone: to },
        content: body,
      })
      if (!saasRes.success) {
        return { success: false, provider: 'saas', error: saasRes.error }
      }
      return { success: true, provider: 'saas' }
    }

    const recordSmsOutcome = async (ok: boolean) => {
      if (settings?.mode === 'saas' && settings?.saasApiKey) {
        await recordManagedChannelOutcome({
          settings,
          channel: 'sms',
          sent: 1,
          delivered: ok ? 1 : 0,
          failed: ok ? 0 : 1,
          alsoUpdateHistory: true,
        })
      }
    }

    if (
      preferredProvider === 'twilio' ||
      (preferredProvider === 'payload' && typeof smsPayload?.sendSMS !== 'function' && hasTwilio)
    ) {
      if (!hasTwilio) {
        logChannelWarning(
          payload,
          'sms',
          'Twilio SMS provider selected but Twilio credentials (Account SID, Auth Token, From Number) are incomplete.',
          { to },
        )
        return { success: false, error: 'Twilio credentials incomplete' }
      }

      const twilioRes = await sendViaTwilio({
        accountSid: twilioSid!,
        authToken: twilioToken!,
        fromNumber: twilioFrom!,
        to,
        body,
      })

      if (!twilioRes.ok) {
        logChannelWarning(payload, 'sms', twilioRes.error || 'Twilio dispatch failed', { to })
        await recordSmsOutcome(false)
        return { success: false, provider: 'twilio', error: twilioRes.error }
      }

      await recordSmsOutcome(true)
      return { success: true, provider: 'twilio', sid: twilioRes.sid }
    }

    if (
      preferredProvider === 'telnyx' ||
      (preferredProvider === 'payload' && typeof smsPayload?.sendSMS !== 'function' && hasTelnyx)
    ) {
      if (!hasTelnyx) {
        logChannelWarning(
          payload,
          'sms',
          'Telnyx SMS provider selected but Telnyx credentials (API Key, From Number) are incomplete.',
          { to },
        )
        return { success: false, error: 'Telnyx credentials incomplete' }
      }

      const telnyxRes = await sendViaTelnyx({
        apiKey: telnyxApiKey!,
        fromNumber: telnyxFrom!,
        to,
        body,
      })

      if (!telnyxRes.ok) {
        logChannelWarning(payload, 'sms', telnyxRes.error || 'Telnyx dispatch failed', { to })
        await recordSmsOutcome(false)
        return { success: false, provider: 'telnyx', error: telnyxRes.error }
      }

      await recordSmsOutcome(true)
      return { success: true, provider: 'telnyx', sid: telnyxRes.sid }
    }

    if (preferredProvider === 'apprise' && (settings?.appriseUrl || process.env.APPRISE_URL)) {
      const { dispatchApprise } = await import('./apprise')
      const res = await dispatchApprise({
        payload,
        title: settings?.senderName || 'SMS',
        body,
        tags: 'sms',
      })
      await recordSmsOutcome(res.success)
      return { success: res.success, provider: 'apprise', error: res.error }
    }

    if (typeof smsPayload?.sendSMS === 'function') {
      try {
        await smsPayload.sendSMS({ to, body })
        await recordSmsOutcome(true)
        return { success: true, provider: 'payload' }
      } catch (sendErr) {
        await recordSmsOutcome(false)
        throw sendErr
      }
    }

    logChannelWarning(
      payload,
      'sms',
      'SMS provider is not configured (set Twilio/Telnyx credentials in NotificationSettings or configure payload.sendSMS).',
      { to },
    )
    return { success: false, error: 'SMS provider not configured' }
  } catch (err: unknown) {
    const errorMsg = logChannelError(payload, 'sms', 'SMS dispatch failed', err, { to })
    return { success: false, error: errorMsg }
  }
}
