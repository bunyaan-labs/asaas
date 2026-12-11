/**
 * Optional host-provided notification integrations. Previously these were
 * implicit imports from the Asaas platform internals — now they are passed
 * explicitly so the plugin stays self-contained. All are optional and
 * degrade gracefully when omitted.
 */
export interface MarketingNotifications {
  /** Called when an admin replies to a contact submission. */
  sendEmailNotification?: (template: string, to: string, content: string) => Promise<unknown>
  /** Called when a new subscriber signs up. */
  sendEmailForAdmins?: (template: string, data?: unknown, payload?: unknown) => Promise<unknown>
}

export interface ReadEmailTemplateArgs {
  headline: string
  content: string
  unsubscribeUrlPlaceholder?: string
  cta?: {
    url: string
    buttonLabel: string
  }
}

/** Branded email renderer used for newsletters; returning null/undefined falls back to the plain template. */
export type ReadEmailTemplate = (args: ReadEmailTemplateArgs) => Promise<string | null | undefined>

// ── Legacy module-level state (deprecated) ──────────────────────────────────
// These are kept for backward compatibility but should not be used in new code.
// In serverless environments, module-level state can leak across requests.

let _notifications: MarketingNotifications | undefined
let _readEmailTemplate: ReadEmailTemplate | undefined

/**
 * Called once by the marketing plugin with host-provided integrations.
 * Omitted integrations are skipped (no-op).
 *
 * @deprecated This function stores state at the module level which is unsafe
 * in serverless environments. The plugin factory now stores integrations in
 * `config.custom.marketingPlugin`. Use `getNotificationsFromPayload(payload)`
 * or `getReadEmailTemplateFromPayload(payload)` from
 * `'@bunyaan/payload-marketing/utils/config'` instead.
 */
export function configureIntegrations(options: {
  notifications?: MarketingNotifications
  readEmailTemplate?: ReadEmailTemplate
}): void {
  _notifications = options.notifications
  _readEmailTemplate = options.readEmailTemplate
}

/**
 * @deprecated This function reads from module-level state which is unsafe
 * in serverless environments. Use `getNotificationsFromPayload(req.payload)`
 * from `'@bunyaan/payload-marketing/utils/config'` instead.
 */
export function getNotifications(): MarketingNotifications | undefined {
  return _notifications
}

/**
 * @deprecated This function reads from module-level state which is unsafe
 * in serverless environments. Use `getReadEmailTemplateFromPayload(req.payload)`
 * from `'@bunyaan/payload-marketing/utils/config'` instead.
 */
export function getReadEmailTemplate(): ReadEmailTemplate | undefined {
  return _readEmailTemplate
}
