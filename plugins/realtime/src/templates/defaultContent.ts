import type { Payload } from 'payload'
import { resolveServerUrl } from './compiler'
import type {
  ChannelTemplateOutput,
  EventTemplateDefinition,
  NotificationChannel,
  NotificationTemplatesMap,
  NotifyRecipient,
  TemplateContext,
  TemplateResolver,
} from '../types'

export interface EmailContentItem {
  title: string
  content: string
  cta: {
    url: string
    buttonLabel: string
  }
}

export type EmailContentMap = Record<string, EmailContentItem>

/**
 * Global content registry for notification copy and translations.
 * Allows plugins (e.g. @bunyaan/asaas) and consumer apps to register custom event copy.
 */
export const registeredEmailTranslations: Record<string, EmailContentMap> = {
  en: {},
  ar: {},
}

/**
 * Register custom notification content/copy for one or more locales.
 */
export function registerNotificationContent(
  translations: Record<string, EmailContentMap>,
): void {
  for (const [locale, map] of Object.entries(translations)) {
    const norm = locale.startsWith('ar') ? 'ar' : locale
    registeredEmailTranslations[norm] = {
      ...(registeredEmailTranslations[norm] || {}),
      ...map,
    }
  }
}

/**
 * Baseline default fallback (purely generic, empty by default).
 * Consumers and domain plugins (like @bunyaan/asaas) register their own domain-specific events.
 */
export const defaultEmailTranslations: Record<string, EmailContentMap> = {
  en: {},
  ar: {},
}

/**
 * Resolves the email content map for a given locale, optionally prefixing CTA URLs with baseUrl.
 * Checks:
 * 1. Payload config options (`payload.config.custom.notificationsPluginOptions.emailContent`)
 * 2. Globally registered translations (`registeredEmailTranslations`)
 * 3. Default fallback (`defaultEmailTranslations`)
 */
export const getEmailContent = (
  locale: string = 'en',
  baseUrl?: string,
  payload?: Payload,
): EmailContentMap => {
  const normLocale = locale.startsWith('ar') ? 'ar' : 'en'
  const customConfigMap = (payload?.config?.custom as any)?.notificationsPluginOptions?.emailContent?.[normLocale]
  const registeredMap = registeredEmailTranslations[normLocale] || {}
  const fallbackMap = defaultEmailTranslations[normLocale] || {}

  const mergedDict: EmailContentMap = {
    ...fallbackMap,
    ...registeredMap,
    ...(customConfigMap || {}),
  }

  const resolvedBaseUrl = (baseUrl || resolveServerUrl()).replace(/\/+$/, '')

  const mapped: EmailContentMap = {}
  for (const [key, val] of Object.entries(mergedDict)) {
    if (!val) continue
    mapped[key] = {
      title: val.title,
      content: val.content,
      cta: {
        url: val.cta?.url?.startsWith('/') ? `${resolvedBaseUrl}${val.cta.url}` : (val.cta?.url || ''),
        buttonLabel: val.cta?.buttonLabel || '',
      },
    }
  }

  return mapped
}


// ---------------------------------------------------------------------------
// Standalone Multi-Channel Notification Template Registry
// ---------------------------------------------------------------------------

/**
 * Globally registered event -> channel templates (shared across locales unless overridden).
 * `@bunyaan/payload-realtime` ships with ZERO hardcoded domain templates;
 * host apps or ecosystem plugins (such as `@bunyaan/asaas`) register templates here
 * or via `realtimePlugin({ templates })`.
 */
export const registeredGlobalTemplates: NotificationTemplatesMap = {}

/**
 * Locale-specific registered event -> channel templates (e.g. `en`, `ar`, `fr`).
 */
export const registeredLocaleTemplates: Record<string, NotificationTemplatesMap> = {}

let nextRegistrationSeq = 0
const registeredGlobalSeq: Record<string, Record<string, number>> = {}
const registeredLocaleSeq: Record<string, Record<string, Record<string, number>>> = {}

const EVENT_DEFINITION_KEYS = new Set([
  'category',
  'email',
  'sms',
  'push',
  'whatsapp',
  'telegram',
  'apprise',
  'realtime',
  'alert',
  'default',
])

function isEventTemplateDefinition(value: unknown): value is EventTemplateDefinition {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  return Object.keys(value).some((key) => EVENT_DEFINITION_KEYS.has(key))
}

function normalizeTemplateLocale(locale?: string): string {
  if (!locale) return 'en'
  const lower = locale.toLowerCase()
  if (lower.startsWith('ar')) return 'ar'
  if (lower.startsWith('en')) return 'en'
  const [base] = lower.split('-')
  return base || 'en'
}

function mergeEventMap(
  target: NotificationTemplatesMap,
  source: NotificationTemplatesMap,
  overwrite: boolean,
  seqTarget?: Record<string, Record<string, number>>,
): void {
  const seq = ++nextRegistrationSeq
  for (const [eventKey, definition] of Object.entries(source)) {
    if (!definition || typeof definition !== 'object') continue
    if (overwrite || !target[eventKey]) {
      target[eventKey] = { ...definition }
    } else {
      target[eventKey] = {
        ...target[eventKey],
        ...definition,
      }
    }
    if (seqTarget) {
      seqTarget[eventKey] = seqTarget[eventKey] || {}
      for (const [fieldKey, fieldVal] of Object.entries(definition)) {
        if (fieldVal !== undefined) {
          seqTarget[eventKey][fieldKey] = seq
        }
      }
    }
  }
}

/**
 * Register or override multi-channel notification templates for any event and channel.
 *
 * Accepts either:
 * - A flat map keyed by event name: `{ ORDER_PLACED: { email: ..., sms: ..., push: ... } }`
 * - A locale-keyed map: `{ en: { ORDER_PLACED: ... }, ar: { ORDER_PLACED: ... } }`
 *
 * Subsequent calls merge per event and per channel, allowing developers to override
 * just `ORDER_PLACED.email` while keeping other channel templates intact.
 */
export function registerNotificationTemplates(
  templates: NotificationTemplatesMap | Record<string, NotificationTemplatesMap>,
  options?: { locale?: string; overwrite?: boolean },
): void {
  if (!templates || typeof templates !== 'object') return
  const overwrite = options?.overwrite ?? false

  if (options?.locale) {
    const norm = normalizeTemplateLocale(options.locale)
    registeredLocaleTemplates[norm] = registeredLocaleTemplates[norm] || {}
    registeredLocaleSeq[norm] = registeredLocaleSeq[norm] || {}
    mergeEventMap(
      registeredLocaleTemplates[norm],
      templates as NotificationTemplatesMap,
      overwrite,
      registeredLocaleSeq[norm],
    )
    return
  }

  for (const [key, entry] of Object.entries(templates)) {
    if (!entry || typeof entry !== 'object') continue
    if (isEventTemplateDefinition(entry)) {
      mergeEventMap(
        registeredGlobalTemplates,
        { [key]: entry },
        overwrite,
        registeredGlobalSeq,
      )
    } else {
      const norm = normalizeTemplateLocale(key)
      registeredLocaleTemplates[norm] = registeredLocaleTemplates[norm] || {}
      registeredLocaleSeq[norm] = registeredLocaleSeq[norm] || {}
      mergeEventMap(
        registeredLocaleTemplates[norm],
        entry as NotificationTemplatesMap,
        overwrite,
        registeredLocaleSeq[norm],
      )
    }
  }
}

/**
 * Clears all programmatically registered multi-channel templates (useful in tests).
 */
export function clearNotificationTemplates(): void {
  nextRegistrationSeq = 0
  for (const key of Object.keys(registeredGlobalTemplates)) {
    delete registeredGlobalTemplates[key]
  }
  for (const key of Object.keys(registeredGlobalSeq)) {
    delete registeredGlobalSeq[key]
  }
  for (const key of Object.keys(registeredLocaleTemplates)) {
    delete registeredLocaleTemplates[key]
  }
  for (const key of Object.keys(registeredLocaleSeq)) {
    delete registeredLocaleSeq[key]
  }
}

/**
 * Returns a snapshot of currently registered global and locale templates.
 */
export function getRegisteredNotificationTemplates(): {
  global: NotificationTemplatesMap
  locales: Record<string, NotificationTemplatesMap>
} {
  return {
    global: { ...registeredGlobalTemplates },
    locales: { ...registeredLocaleTemplates },
  }
}

function normalizeResolvedOutput(raw: string | ChannelTemplateOutput): ChannelTemplateOutput {
  if (typeof raw === 'string') {
    return { body: raw, text: raw, content: raw }
  }
  const title = raw.title ?? raw.subject ?? raw.headline
  const body = raw.body ?? raw.content ?? raw.text
  return {
    ...raw,
    title,
    subject: raw.subject ?? title,
    headline: raw.headline ?? title,
    body,
    content: raw.content ?? body,
    text: raw.text ?? body,
    url: raw.url ?? raw.cta?.url,
  }
}

function mapChannelToTemplateKeys(channel: NotificationChannel): Array<keyof EventTemplateDefinition> {
  switch (channel) {
    case 'socket':
      return ['realtime', 'default']
    case 'in-app':
      return ['alert', 'realtime', 'default']
    case 'realtime':
      return ['realtime', 'alert', 'default']
    case 'alert':
      return ['alert', 'realtime', 'default']
    case 'email':
      return ['email', 'default']
    case 'sms':
      return ['sms', 'default']
    case 'push':
      return ['push', 'realtime', 'alert', 'default']
    case 'whatsapp':
      return ['whatsapp', 'apprise', 'sms', 'default']
    case 'telegram':
      return ['telegram', 'apprise', 'sms', 'default']
    case 'apprise':
      return ['apprise', 'default']
    case 'database':
      return ['realtime', 'alert', 'default']
    default:
      return ['default']
  }
}

function pickDefinitionFromLayer(
  layer: NotificationTemplatesMap | Record<string, NotificationTemplatesMap> | undefined,
  event: string,
  locale: string,
): EventTemplateDefinition | undefined {
  if (!layer) return undefined
  const norm = normalizeTemplateLocale(locale)

  // Check locale-nested first if key is not directly an EventTemplateDefinition
  const maybeLocaleBucket = (layer as Record<string, unknown>)[norm]
  if (
    maybeLocaleBucket &&
    typeof maybeLocaleBucket === 'object' &&
    !isEventTemplateDefinition(maybeLocaleBucket)
  ) {
    const def = (maybeLocaleBucket as NotificationTemplatesMap)[event]
    if (def) return def
  }

  const maybeDirect = (layer as NotificationTemplatesMap)[event]
  if (maybeDirect && isEventTemplateDefinition(maybeDirect)) {
    return maybeDirect
  }

  return undefined
}

/**
 * Resolves a channel-specific template for an event and locale.
 * Lookup order:
 * 1. `pluginTemplates` (locale-specific -> flat event)
 * 2. `registeredLocaleTemplates[locale]`
 * 3. `registeredGlobalTemplates[event]`
 * 4. `registeredLocaleTemplates['en']`
 * 5. Legacy `getEmailContent` map (`emailContent` / `registeredEmailTranslations`)
 */
export async function resolveEventChannelTemplate(args: {
  event: string
  channel: NotificationChannel
  locale?: string
  data?: Record<string, any>
  recipient?: NotifyRecipient
  serverUrl?: string
  siteName?: string
  pluginTemplates?: NotificationTemplatesMap | Record<string, NotificationTemplatesMap>
  emailContentOption?: Record<string, EmailContentMap>
  payload?: Payload
}): Promise<ChannelTemplateOutput | null> {
  const locale = args.locale || 'en'
  const normLocale = normalizeTemplateLocale(locale)
  const data = args.data || {}
  const serverUrl = args.serverUrl || resolveServerUrl(data?.req)

  const ctx: TemplateContext = {
    event: args.event,
    locale,
    data,
    recipient: args.recipient,
    serverUrl,
    siteName: args.siteName,
  }

  const templateKeys = mapChannelToTemplateKeys(args.channel)
  const pluginDef = pickDefinitionFromLayer(args.pluginTemplates, args.event, locale)

  // 1. Direct plugin option overrides always win
  if (pluginDef) {
    for (const key of templateKeys) {
      if (key === 'category') continue
      const resolver = pluginDef[key] as TemplateResolver<string | ChannelTemplateOutput> | undefined
      if (resolver === undefined) continue
      const resolved = typeof resolver === 'function' ? await resolver(ctx) : resolver
      if (resolved) {
        return normalizeResolvedOutput(resolved)
      }
    }
  }

  // 2. Compare registered layers by recency (`seq`) per channel key so flat overrides win
  //    over earlier locale defaults while newer locale-specific registrations still win.
  const registeredCandidates: Array<{
    def: EventTemplateDefinition | undefined
    seqMap: Record<string, number> | undefined
    tieBreaker: number
  }> = [
    {
      def: registeredLocaleTemplates[normLocale]?.[args.event],
      seqMap: registeredLocaleSeq[normLocale]?.[args.event],
      tieBreaker: 3,
    },
    {
      def: registeredGlobalTemplates[args.event],
      seqMap: registeredGlobalSeq[args.event],
      tieBreaker: 2,
    },
  ]
  if (normLocale !== 'en') {
    registeredCandidates.push({
      def: registeredLocaleTemplates.en?.[args.event],
      seqMap: registeredLocaleSeq.en?.[args.event],
      tieBreaker: 1,
    })
  }

  for (const key of templateKeys) {
    if (key === 'category') continue
    const scored = registeredCandidates
      .filter((c) => c.def && c.def[key] !== undefined)
      .sort((a, b) => {
        const seqDiff = (b.seqMap?.[key] ?? 0) - (a.seqMap?.[key] ?? 0)
        return seqDiff !== 0 ? seqDiff : b.tieBreaker - a.tieBreaker
      })

    for (const candidate of scored) {
      const resolver = candidate.def?.[key] as
        | TemplateResolver<string | ChannelTemplateOutput>
        | undefined
      if (resolver === undefined) continue
      const resolved = typeof resolver === 'function' ? await resolver(ctx) : resolver
      if (resolved) {
        return normalizeResolvedOutput(resolved)
      }
    }
  }

  // Fallback to legacy EmailContentMap if registered
  const legacyMap = getEmailContent(locale, serverUrl, args.payload)
  const legacyItem = legacyMap?.[args.event]
  if (legacyItem) {
    return normalizeResolvedOutput({
      title: legacyItem.title,
      subject: legacyItem.title,
      headline: legacyItem.title,
      content: legacyItem.content,
      body: legacyItem.content,
      cta: legacyItem.cta?.url
        ? { url: legacyItem.cta.url, buttonLabel: legacyItem.cta.buttonLabel, label: legacyItem.cta.buttonLabel }
        : undefined,
      url: legacyItem.cta?.url,
    })
  }

  return null
}
