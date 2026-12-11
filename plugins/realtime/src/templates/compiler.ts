import ejs from 'ejs'
import fs from 'fs'
import juice from 'juice'
import path from 'path'
import { fileURLToPath } from 'url'
import type { Payload } from 'payload'
import type { RenderEmailTemplateOptions } from './types'
import type { BrandIdentity, NotificationSettingsData, SiteInfoResolution } from '../types'

let cachedTemplate: string | null = null
let registeredDefaultEmailLayout:
  | string
  | ((data: RenderEmailTemplateOptions) => string)
  | undefined
let registeredSiteInfoResolver:
  | ((payload: Payload, locale?: string) => Promise<SiteInfoResolution>)
  | undefined

/**
 * Registers a default outer email layout (raw HTML/EJS string, file path, or function)
 * so host apps or companion plugins can supply branded styling without coupling the core plugin.
 */
export function registerDefaultEmailLayout(
  template: string | ((data: RenderEmailTemplateOptions) => string),
): void {
  registeredDefaultEmailLayout = template
  cachedTemplate = null
}

/**
 * Registers a default site metadata resolver (`siteName`, `logoUrl`, `contactEmail`).
 */
export function registerSiteInfoResolver(
  resolver: (payload: Payload, locale?: string) => Promise<SiteInfoResolution>,
): void {
  registeredSiteInfoResolver = resolver
}

function getTemplateContent(customTemplate?: string | ((data: any) => string)): string {
  // If a function override was provided, signal the caller to use it directly
  // (we return a sentinel value; the caller handles it)
  if (typeof customTemplate === 'function') {
    // Callers that pass a function skip this path entirely
    return ''
  }

  // If a custom file path or raw template string was provided, attempt to use it
  if (typeof customTemplate === 'string' && customTemplate.trim()) {
    if (
      customTemplate.includes('<%') ||
      customTemplate.includes('<html') ||
      customTemplate.includes('<body') ||
      customTemplate.includes('<div')
    ) {
      return customTemplate
    }

    try {
      const resolved = path.isAbsolute(customTemplate)
        ? customTemplate
        : path.resolve(process.cwd(), customTemplate)
      if (fs.existsSync(resolved)) {
        return fs.readFileSync(resolved, 'utf8')
      }
    } catch {
      // Fall through to built-in template
    }
    console.warn(
      `[notifications] emailTemplate path "${customTemplate}" could not be read. Falling back to built-in template.`,
    )
  }

  if (cachedTemplate) return cachedTemplate

  try {
    const currentDir = path.dirname(fileURLToPath(import.meta.url))
    const templatePath = path.join(currentDir, 'emailTemplate.ejs')
    if (fs.existsSync(templatePath)) {
      cachedTemplate = fs.readFileSync(templatePath, 'utf8')
      return cachedTemplate
    }
  } catch {
    // Fallback if import.meta.url is unavailable
  }

  try {
    const cwdTemplatePath = path.join(process.cwd(), 'src/emails/emailTemplate.ejs')
    if (fs.existsSync(cwdTemplatePath)) {
      cachedTemplate = fs.readFileSync(cwdTemplatePath, 'utf8')
      return cachedTemplate
    }
  } catch {
    // Ignore fallback failure
  }

  // Robust inline HTML fallback if file resolution fails in bundled environments
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title><%= headline %></title>
  <style>
    body { font-family: sans-serif; background-color: #f7fafc; color: #1a202c; padding: 20px; }
    .email-container { max-width: 600px; margin: 0 auto; background: #ffffff; padding: 30px; border-radius: 12px; border: 1px solid #e2e8f0; }
    .header { text-align: center; margin-bottom: 24px; font-weight: bold; font-size: 20px; }
    .logo-img { max-height: 48px; max-width: 200px; height: auto; width: auto; display: inline-block; vertical-align: middle; }
    .logo-text { font-size: 20px; font-weight: bold; color: #1a202c; }
    .headline { font-size: 22px; font-weight: bold; margin-bottom: 16px; }
    .content { line-height: 1.6; font-size: 15px; }
    .cta-container { text-align: center; margin-top: 24px; }
    .cta-button { display: inline-block; background: #004289; color: #ffffff; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 600; }
    .footer { margin-top: 32px; border-top: 1px solid #e2e8f0; padding-top: 16px; font-size: 12px; color: #718096; text-align: center; }
  </style>
</head>
<body>
  <div class="email-container">
    <div class="header">
      <% if (typeof logoUrl !== 'undefined' && logoUrl) { %>
        <img src="<%= logoUrl %>" alt="<%= typeof siteName !== 'undefined' && siteName ? siteName : 'Logo' %>" class="logo-img" style="max-height: 48px; max-width: 200px; display: inline-block; vertical-align: middle;" />
      <% } %>
      <% if (typeof siteName !== 'undefined' && siteName) { %>
        <div class="logo-text" style="font-size: 20px; font-weight: bold; margin-top: <%= (typeof logoUrl !== 'undefined' && logoUrl) ? '8px' : '0' %>;"><%= siteName %></div>
      <% } %>
    </div>
    <div class="content">
      <h1 class="headline"><%= headline %></h1>
      <div><%- content %></div>
      <% if (typeof cta !== 'undefined' && cta && cta.url && cta.buttonLabel) { %>
        <div class="cta-container">
          <a href="<%= cta.url %>" class="cta-button"><%= cta.buttonLabel %></a>
        </div>
      <% } %>
    </div>
    <div class="footer">
      <div>© <%= new Date().getFullYear() %> <%= typeof siteName !== 'undefined' && siteName ? siteName : '' %>. All rights reserved.</div>
      <% if (typeof contactEmail !== 'undefined' && contactEmail) { %>
        <div style="margin-top: 8px;">If you have any questions, please contact us at <%= contactEmail %></div>
      <% } %>
    </div>
  </div>
</body>
</html>`
}

export function resolveServerUrl(req?: any): string {
  if (req) {
    try {
      const getHeader = (name: string): string | null => {
        if (typeof req.get === 'function') return req.get(name)
        if (req.headers) {
          if (typeof req.headers.get === 'function') return req.headers.get(name)
          const val = req.headers[name] || req.headers[name.toLowerCase()]
          return Array.isArray(val) ? val[0] : val || null
        }
        const val = req[name] || req[name?.toLowerCase?.()]
        return Array.isArray(val) ? val[0] : val || null
      }
      const forwardedHost = getHeader('x-forwarded-host')
      const host = forwardedHost || getHeader('host') || req.host
      const forwardedProto = getHeader('x-forwarded-proto')
      const proto =
        forwardedProto ||
        req.protocol ||
        (host && !host.startsWith('localhost') && !host.startsWith('127.0.0.1') ? 'https' : 'http')
      if (host) {
        const cleanHost = String(host).split(',')[0].trim()
        const cleanProto = String(proto).split(',')[0].trim().replace(/:+$/, '')
        return `${cleanProto}://${cleanHost}`
      }
      if (req.url && typeof req.url === 'string') {
        const parsed = new URL(req.url, 'http://localhost')
        if (parsed.host && parsed.host !== 'localhost' && parsed.host !== '127.0.0.1') {
          return parsed.origin
        }
      }
    } catch {
      // ignore
    }
  }

  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin
  }

  const envUrl = process.env.NEXT_PUBLIC_SERVER_URL || process.env.PAYLOAD_PUBLIC_SERVER_URL
  if (envUrl) {
    const isLocalhost = envUrl.includes('localhost') || envUrl.includes('127.0.0.1')
    if (process.env.NODE_ENV === 'production' && isLocalhost) {
      if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
        return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      }
      if (process.env.VERCEL_URL) {
        return `https://${process.env.VERCEL_URL}`
      }
    } else {
      return envUrl.replace(/\/+$/, '')
    }
  }

  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`
  }

  return (envUrl || 'http://localhost:3000').replace(/\/+$/, '')
}

function resolveStringValue(val: any, locale?: string): string | undefined {
  if (!val) return undefined
  if (typeof val === 'string' && val.trim()) return val.trim()
  if (typeof val === 'object') {
    if (locale && typeof val[locale] === 'string' && val[locale].trim()) {
      return val[locale].trim()
    }
    if (typeof val.en === 'string' && val.en.trim()) return val.en.trim()
    if (typeof val.ar === 'string' && val.ar.trim()) return val.ar.trim()
    for (const k of Object.keys(val)) {
      if (typeof val[k] === 'string' && val[k].trim()) return val[k].trim()
    }
  }
  return undefined
}

function extractDomainFromUrl(rawUrl?: string): string | undefined {
  if (!rawUrl || !rawUrl.trim()) return undefined
  const trimmed = rawUrl.trim()
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : trimmed.startsWith('localhost') || trimmed.startsWith('127.0.0.1')
        ? `http://${trimmed}`
        : `https://${trimmed}`
    return new URL(withProtocol).host
  } catch {
    return trimmed.replace(/^https?:\/\//i, '').split('/')[0] || undefined
  }
}

function normalizeAbsoluteUrl(urlOrPath?: string, serverUrl?: string): string | undefined {
  if (!urlOrPath || typeof urlOrPath !== 'string' || !urlOrPath.trim()) return undefined
  const trimmed = urlOrPath.trim()
  if (trimmed.startsWith('/')) {
    return serverUrl ? `${serverUrl.replace(/\/+$/, '')}${trimmed}` : trimmed
  }
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:')) {
    return trimmed
  }
  const normalizedBase =
    trimmed.startsWith('localhost') || trimmed.startsWith('127.0.0.1')
      ? `http://${trimmed}`
      : `https://${trimmed}`
  return normalizedBase.replace(/\/+$/, '')
}

/**
 * Resolves the tenant's unified brand identity (`name`, `domain`, `serverUrl`,
 * `logoUrl`, `iconUrl`, `contactEmail`) from host `siteInfoResolver` (e.g. Asaas
 * Website Settings), `NotificationSettings` overrides, and environment defaults.
 */
export async function resolveBrandIdentity(
  payload?: Payload,
  options?: {
    locale?: string
    req?: unknown
    settings?: Partial<NotificationSettingsData> | null
  },
): Promise<BrandIdentity> {
  const locale = options?.locale
  const pluginOpts = (payload?.config?.custom as any)?.notificationsPluginOptions
  const resolver =
    (pluginOpts?.siteInfoResolver as
      | ((p: Payload, loc?: string) => Promise<SiteInfoResolution>)
      | undefined) ?? registeredSiteInfoResolver

  let resolvedInfo: SiteInfoResolution | null = null
  if (payload && typeof resolver === 'function') {
    resolvedInfo = await resolver(payload, locale).catch(() => null)
  }

  let notifSettings: Partial<NotificationSettingsData> | null | undefined = options?.settings
  if (!notifSettings && payload && typeof (payload as any).findGlobal === 'function') {
    const settingsSlug = pluginOpts?.settingsGlobal || 'notification-settings'
    notifSettings = await (payload as any)
      .findGlobal({
        slug: settingsSlug,
        depth: 0,
        overrideAccess: true,
      })
      .catch(() => null)
  }

  const rawBrandDomain = resolveStringValue(notifSettings?.brandDomain, locale)
  const fallbackServerUrl = resolveServerUrl(options?.req)
  const serverUrl = (
    normalizeAbsoluteUrl(rawBrandDomain) ||
    normalizeAbsoluteUrl(resolvedInfo?.serverUrl) ||
    fallbackServerUrl
  ).replace(/\/+$/, '')

  const domain =
    extractDomainFromUrl(rawBrandDomain) || resolvedInfo?.domain || extractDomainFromUrl(serverUrl)

  const name =
    resolveStringValue(notifSettings?.senderName, locale) ||
    resolveStringValue(notifSettings?.emailFromName, locale) ||
    resolvedInfo?.brandName ||
    resolvedInfo?.siteName ||
    process.env.NEXT_PUBLIC_SITE_NAME ||
    process.env.SITE_NAME

  const rawLogoUrl =
    resolveStringValue(notifSettings?.brandLogoUrl, locale) || resolvedInfo?.logoUrl
  const logoUrl = normalizeAbsoluteUrl(rawLogoUrl, serverUrl)

  const rawIconUrl =
    resolveStringValue(notifSettings?.brandIconUrl, locale) || resolvedInfo?.iconUrl || logoUrl
  const iconUrl = normalizeAbsoluteUrl(rawIconUrl, serverUrl)

  const contactEmail =
    resolveStringValue(notifSettings?.emailFromAddress, locale) || resolvedInfo?.contactEmail

  return {
    ...(name ? { name } : {}),
    ...(domain ? { domain } : {}),
    ...(serverUrl ? { serverUrl } : {}),
    ...(logoUrl ? { logoUrl } : {}),
    ...(iconUrl ? { iconUrl } : {}),
    ...(contactEmail ? { contactEmail } : {}),
  }
}

/**
 * Compiles and inlines CSS for transactional HTML emails.
 *
 * Respects the `emailTemplate` option stored in `payload.config.custom.notificationsPluginOptions`:
 * - If it's a function, it's called with the template data and the result is CSS-inlined.
 * - If it's a string path, the EJS file at that path is loaded and compiled.
 * - Otherwise the built-in EJS template is used.
 */
export async function renderEmailTemplate(
  data: RenderEmailTemplateOptions,
  options?: { payload?: Payload; req?: any },
): Promise<string> {
  // ── Resolve payload fallback if not explicitly passed ──────────────────
  let payloadInstance = options?.payload
  if (!payloadInstance) {
    try {
      const { getPayload } = await import('payload')
      const configModule = await import('@payload-config' as any)
      const config = configModule.default || configModule
      payloadInstance = await getPayload({ config })
    } catch {
      // payload fallback unavailable
    }
  }

  // ── Resolve custom template from plugin config or registered default ──
  const pluginOpts = (payloadInstance?.config?.custom as any)?.notificationsPluginOptions
  const customTemplate =
    (pluginOpts?.emailTemplate as
      | string
      | ((data: RenderEmailTemplateOptions) => string)
      | undefined) ?? registeredDefaultEmailLayout

  // If a renderer function was provided, use it directly
  if (typeof customTemplate === 'function') {
    try {
      const rawHtml = customTemplate(data)
      return juice(rawHtml)
    } catch (err) {
      console.warn(
        '[notifications] Custom emailTemplate function threw; falling back to built-in layout.',
        err,
      )
    }
  }

  const templateContent = getTemplateContent(customTemplate)

  const brand = await resolveBrandIdentity(payloadInstance, {
    locale: data?.locale,
    req: options?.req || (data as any)?.req,
  })

  const siteName =
    resolveStringValue(data?.siteName || data?.siteTitle, data?.locale) ||
    brand.name ||
    'Notifications'
  let logoUrl =
    typeof data?.logoUrl === 'string' && data.logoUrl.trim()
      ? data.logoUrl.trim()
      : typeof data?.logo === 'string' && data.logo.trim()
        ? data.logo.trim()
        : brand.logoUrl
  const contactEmail =
    typeof data?.contactEmail === 'string' && data.contactEmail.trim()
      ? data.contactEmail.trim()
      : brand.contactEmail

  const baseUrl = brand.serverUrl || resolveServerUrl(options?.req || (data as any)?.req)

  // Ensure absolute logo URL
  if (logoUrl && typeof logoUrl === 'string' && logoUrl.startsWith('/')) {
    logoUrl = `${baseUrl}${logoUrl}`
  }

  // Ensure absolute CTA URL in emails so email clients never render broken relative links
  let resolvedCta = data?.cta
  if (resolvedCta?.url && typeof resolvedCta.url === 'string' && resolvedCta.url.startsWith('/')) {
    resolvedCta = {
      ...resolvedCta,
      url: `${baseUrl}${resolvedCta.url}`,
    }
  }

  const preInlinedCSS = ejs.render(templateContent, {
    ...data,
    siteName,
    siteTitle: siteName,
    logoUrl,
    logo: logoUrl,
    contactEmail: contactEmail || data?.contactEmail,
    cta: resolvedCta || {},
  })

  return juice(preInlinedCSS)
}

/**
 * Backward compatibility helper matching the original readEmailTemplate signature.
 */
export const readEmailTemplate = async (
  data: RenderEmailTemplateOptions,
  payload?: Payload,
): Promise<string> => {
  return renderEmailTemplate(data, { payload })
}
