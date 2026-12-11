import type { Payload } from 'payload'
import { getMultisitesTranslations, interpolateTemplate } from '../../i18n'
import { isAgentAdmin } from '../../utils/config'
import { getBunyaanRealtimeCloudStatus } from './cloudBridge'

export type MultisitesAlertKind =
  | 'site_offline'
  | 'site_degraded'
  | 'site_recovered'
  | 'ssl_expiring'
  | 'security_incident'
  | 'network_event'

export interface DispatchMultisitesAlertArgs {
  kind: MultisitesAlertKind
  siteId: string
  siteName: string
  siteDocId?: string | number
  siteUrl?: string
  title?: string
  body?: string
  severity?: 'critical' | 'high' | 'medium' | 'low' | 'info' | 'warning'
  forceNotify?: boolean
  vars?: Record<string, string | number | undefined>
  deepLinkUrl?: string
  alertChannelOverrides?: string[]
  locale?: string
}

async function readHubAlertSettings(payload: Payload): Promise<Record<string, unknown>> {
  try {
    const settings = await (payload.findGlobal as any)({
      slug: 'multisites-hub-settings',
      overrideAccess: true,
    })
    return (settings as Record<string, unknown>) ?? {}
  } catch {
    return {}
  }
}

function isAlertKindEnabled(
  kind: MultisitesAlertKind,
  severity: DispatchMultisitesAlertArgs['severity'],
  alertingCfg: Record<string, unknown>,
  forceNotify?: boolean,
): boolean {
  if (kind === 'site_offline') return alertingCfg.notifyOnOffline !== false
  if (kind === 'site_recovered') return alertingCfg.notifyOnRecovery !== false
  if (kind === 'ssl_expiring') return alertingCfg.notifyOnSslExpiring !== false
  if (kind === 'security_incident') {
    if (severity === 'critical') return alertingCfg.notifyOnCriticalIncident !== false
    if (severity === 'high') return alertingCfg.notifyOnHighIncident !== false
    return severity === 'medium'
  }
  if (kind === 'network_event') {
    return (
      forceNotify === true ||
      severity === 'critical' ||
      severity === 'high' ||
      alertingCfg.notifyOnHighValueOrder === true
    )
  }
  return true
}

function escapeHtml(input: string): string {
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function buildSmtpAlertEmailHtml(args: {
  title: string
  body: string
  siteName: string
  siteUrl?: string
  severity: string
  hubUrl: string
  includeSmtpOnlyNote: boolean
}): string {
  const safeTitle = escapeHtml(args.title)
  const safeBody = escapeHtml(args.body)
  const safeSiteName = escapeHtml(args.siteName)
  const safeSiteUrl = args.siteUrl ? escapeHtml(args.siteUrl) : ''
  const safeSeverity = escapeHtml(args.severity.toUpperCase())
  const safeHubUrl = escapeHtml(args.hubUrl)

  const badgeColor =
    args.severity === 'critical'
      ? '#dc2626'
      : args.severity === 'high' || args.severity === 'warning'
        ? '#d97706'
        : '#2563eb'

  const smtpNote = args.includeSmtpOnlyNote
    ? `<p style="margin:16px 0 0 0;font-size:12px;color:#64748b;">Sent via Self-Hosted Hub SMTP Email transport. Activate an active Bunyaan Realtime Cloud subscription under Notification Settings (or connect via hub.bunyaan.io) to unlock live WebSocket, Push, Telegram, and WhatsApp notifications.</p>`
    : ''

  return `
    <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:600px;margin:0 auto;padding:20px;border:1px solid #e2e8f0;border-radius:10px;background:#ffffff;color:#0f172a;">
      <div style="margin-bottom:12px;">
        <span style="display:inline-block;padding:3px 10px;border-radius:999px;font-size:11px;font-weight:700;color:#ffffff;background:${badgeColor};">${safeSeverity}</span>
      </div>
      <h2 style="margin:0 0 8px 0;font-size:18px;line-height:1.35;">${safeTitle}</h2>
      <p style="margin:0 0 12px 0;font-size:13px;color:#475569;">
        <strong>Site:</strong> ${safeSiteName}${safeSiteUrl ? ` (${safeSiteUrl})` : ''}
      </p>
      <div style="padding:12px 14px;border-radius:8px;background:#f8fafc;border:1px solid #e2e8f0;font-size:14px;line-height:1.5;margin-bottom:14px;">
        ${safeBody}
      </div>
      <p style="margin:0;font-size:13px;color:#334155;">
        <strong>Hub Path:</strong> <code>${safeHubUrl}</code>
      </p>
      ${smtpNote}
    </div>
  `.trim()
}

function collectionHasField(fields: unknown, targetName: string): boolean {
  if (!Array.isArray(fields)) return false
  for (const field of fields as Array<Record<string, unknown>>) {
    if (field?.name === targetName) return true
    if (Array.isArray(field?.fields) && collectionHasField(field.fields, targetName)) return true
    if (Array.isArray(field?.tabs)) {
      for (const tab of field.tabs as Array<Record<string, unknown>>) {
        if (collectionHasField(tab?.fields, targetName)) return true
      }
    }
  }
  return false
}

async function resolveAdminEmails(payload: Payload): Promise<string[]> {
  const userSlug = String((payload.config as any)?.admin?.user || 'users')
  const adminRoleValues = ['admin', 'super-admin', 'superadmin', 'owner']

  const userCollectionConfig = Array.isArray((payload.config as any)?.collections)
    ? ((payload.config as any).collections as Array<Record<string, unknown>>).find(
        (c) => c?.slug === userSlug,
      )
    : undefined

  let docs: Array<Record<string, unknown>> = []
  if (userCollectionConfig) {
    const hasRole = collectionHasField(userCollectionConfig.fields, 'role')
    const hasRoles = collectionHasField(userCollectionConfig.fields, 'roles')
    const where: any = hasRole
      ? { role: { in: adminRoleValues } }
      : hasRoles
        ? { roles: { in: adminRoleValues } }
        : undefined
    const res = await payload.find({
      collection: userSlug as any,
      where,
      limit: 200,
      depth: 0,
      overrideAccess: true,
    })
    docs = (res?.docs ?? []) as Array<Record<string, unknown>>
  } else {
    try {
      const res = await payload.find({
        collection: userSlug as any,
        where: { role: { equals: 'admin' } },
        limit: 50,
        depth: 0,
        overrideAccess: true,
      })
      docs = (res?.docs ?? []) as Array<Record<string, unknown>>
    } catch {
      docs = []
    }
    if (docs.length === 0) {
      try {
        const res = await payload.find({
          collection: userSlug as any,
          limit: 200,
          depth: 0,
          overrideAccess: true,
        })
        docs = (res?.docs ?? []) as Array<Record<string, unknown>>
      } catch {
        docs = []
      }
    }
  }

  return Array.from(
    new Set(
      docs
        .filter((u) => {
          // If the record contains role/roles/isAdmin metadata, verify admin privilege
          if (u.role !== undefined || u.roles !== undefined || u.isAdmin !== undefined) {
            return isAgentAdmin(payload, u)
          }
          return true
        })
        .map((u) => (typeof u?.email === 'string' ? u.email.trim() : ''))
        .filter((email) => email.includes('@')),
    ),
  )
}

/**
 * Dispatches fleet alerts cleanly according to the Hub's subscription mode:
 * - Active Bunyaan Realtime Cloud (`mode: 'saas'` + `'active' | 'trialing'` + `saasApiKey`):
 *   Dispatches identically to website notifications via `@bunyaan/payload-realtime` `notify()`
 *   (Admin Bell `alert`, WebSocket `realtime`, `email`, `push`, `telegram`, `whatsapp`, etc.).
 * - Self-Hosted Hub without an active Bunyaan Realtime Cloud subscription:
 *   Delivers notifications ONLY via SMTP email (`payload.sendEmail`) using the Hub's own SMTP server
 *   for all enabled alert kinds — never invoking WebSocket, Push, Telegram, WhatsApp, or SMS channels.
 */
export async function dispatchMultisitesAlert(
  payload: Payload,
  args: DispatchMultisitesAlertArgs,
): Promise<{ sent: boolean; via: 'bunyaan-realtime-cloud' | 'smtp-email-only' | 'skipped' }> {
  try {
    const hubSettings = await readHubAlertSettings(payload)
    const alertingCfg = (hubSettings.alerting as Record<string, unknown>) ?? {}
    if (!isAlertKindEnabled(args.kind, args.severity, alertingCfg, args.forceNotify)) {
      return { sent: false, via: 'skipped' }
    }

    const t = getMultisitesTranslations(args.locale ?? 'en').alerts
    const vars = {
      siteName: args.siteName,
      siteUrl: args.siteUrl ?? '',
      severity: args.severity ?? 'info',
      ...(args.vars ?? {}),
    }

    let resolvedTitle = args.title || args.siteName
    let resolvedBody = args.body || ''
    let eventKey = 'multisites.network_event'

    if (args.kind === 'site_offline') {
      resolvedTitle = args.title || interpolateTemplate(t.siteOfflineTitle, vars)
      resolvedBody = args.body || interpolateTemplate(t.siteOfflineBody, vars)
      eventKey = 'multisites.site_offline'
    } else if (args.kind === 'site_degraded') {
      resolvedTitle = args.title || interpolateTemplate(t.siteDegradedTitle, vars)
      resolvedBody = args.body || interpolateTemplate(t.siteDegradedBody, vars)
      eventKey = 'multisites.site_degraded'
    } else if (args.kind === 'site_recovered') {
      resolvedTitle = args.title || interpolateTemplate(t.siteRecoveredTitle, vars)
      resolvedBody = args.body || interpolateTemplate(t.siteRecoveredBody, vars)
      eventKey = 'multisites.site_recovered'
    } else if (args.kind === 'ssl_expiring') {
      resolvedTitle = args.title || interpolateTemplate(t.sslExpiringTitle, vars)
      resolvedBody = args.body || interpolateTemplate(t.sslExpiringBody, vars)
      eventKey = 'multisites.ssl_expiring'
    } else if (args.kind === 'security_incident') {
      resolvedTitle = args.title || interpolateTemplate(t.incidentTitle, vars)
      resolvedBody = args.body || interpolateTemplate(t.incidentBody, vars)
      eventKey = 'multisites.security_incident'
    }

    const isCritical =
      args.severity === 'critical' ||
      args.kind === 'site_offline' ||
      (args.kind === 'ssl_expiring' && Number(args.vars?.days ?? 99) < 5)

    const priority: '1' | '2' | '3' | '4' | '5' = isCritical
      ? '5'
      : args.severity === 'high'
        ? '4'
        : args.kind === 'site_degraded' || args.kind === 'ssl_expiring'
          ? '3'
          : '2'

    const classification: 'info' | 'warning' | 'danger' = isCritical
      ? 'danger'
      : args.severity === 'high' || args.kind === 'site_degraded' || args.kind === 'ssl_expiring'
        ? 'warning'
        : 'info'

    const url =
      args.deepLinkUrl ||
      (args.siteDocId ? `/admin/multisites/sites/${args.siteDocId}` : `/admin/multisites`)

    const cloudStatus = await getBunyaanRealtimeCloudStatus(payload)

    if (cloudStatus.active) {
      let rt: any = null
      try {
        rt = await import('@bunyaan/payload-realtime')
      } catch {
        rt = null
      }

      if (rt && typeof rt.notify === 'function') {
        const configuredChannels = Array.isArray(args.alertChannelOverrides)
          ? args.alertChannelOverrides
          : Array.isArray(alertingCfg.channels)
            ? (alertingCfg.channels as string[])
            : ['alert', 'realtime', 'email', 'push', 'telegram']

        // Ensure in-app persistent alert + WebSocket live toast channels are always included
        const channels = Array.from(new Set(['alert', 'realtime', ...configuredChannels]))
        const emailHtml = buildSmtpAlertEmailHtml({
          title: resolvedTitle,
          body: resolvedBody,
          siteName: args.siteName,
          siteUrl: args.siteUrl,
          severity: args.severity ?? classification,
          hubUrl: url,
          includeSmtpOnlyNote: false,
        })

        const notifyRes = await rt.notify({
          event: eventKey,
          recipients: 'admins',
          channels,
          critical: isCritical,
          category: 'system',
          subject: resolvedTitle,
          content: resolvedBody,
          emailContent: emailHtml,
          cta: {
            url,
            buttonLabel: (args.locale ?? 'en').toLowerCase().startsWith('ar')
              ? 'عرض الموقع في مركز الشبكة'
              : 'Inspect in Network Hub',
          },
          locale: args.locale ?? 'en',
          data: {
            ...vars,
            title: resolvedTitle,
            description: resolvedBody,
            siteId: args.siteId,
            url,
          },
          push: {
            title: resolvedTitle,
            body: resolvedBody,
            url,
          },
          alert: {
            title: resolvedTitle,
            description: resolvedBody,
            classification,
            priority,
            alertType: eventKey,
            url,
          },
          payload,
        })

        const didSend = Boolean(
          notifyRes?.success ||
          (Array.isArray(notifyRes?.channelsDispatched) && notifyRes.channelsDispatched.length > 0),
        )
        return {
          sent: didSend,
          via: didSend ? 'bunyaan-realtime-cloud' : 'skipped',
        }
      }
    }

    // Strict Self-Hosted Policy: without an active Bunyaan Realtime Cloud subscription,
    // send notifications ONLY through email using the admin's own Payload SMTP service
    // (never invoking realtime WS, alert bell, push, telegram, whatsapp, or sms).
    if (typeof (payload as any).sendEmail === 'function') {
      try {
        const emails = await resolveAdminEmails(payload)
        if (emails.length > 0) {
          const html = buildSmtpAlertEmailHtml({
            title: resolvedTitle,
            body: resolvedBody,
            siteName: args.siteName,
            siteUrl: args.siteUrl,
            severity: args.severity ?? classification,
            hubUrl: url,
            includeSmtpOnlyNote: true,
          })
          await (payload as any).sendEmail({
            to: emails,
            subject: resolvedTitle,
            html,
          })
          return { sent: true, via: 'smtp-email-only' }
        }
      } catch {
        // Never throw from alert dispatcher
      }
    }

    return { sent: false, via: 'skipped' }
  } catch {
    return { sent: false, via: 'skipped' }
  }
}
