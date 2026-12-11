import type { GlobalConfig } from 'payload'
import { createDefaultIsAdmin, isRequestAdmin, type IsAdminCheck } from '../utils/roles'

/**
 * Options for creating the NotificationSettings global.
 */
export interface NotificationSettingsOptions {
  /**
   * The global slug. Override when you need a non-standard global slug.
   * @default 'notification-settings'
   */
  slug?: string

  /**
   * Custom predicate returning `true` when the user holds admin privileges.
   * Defaults to checking the `'admin'` role.
   */
  isAdmin?: IsAdminCheck

  /**
   * Admin group label for this global.
   * @default { en: 'Notifications', ar: 'الإشعارات' }
   */
  adminGroup?: { en: string; ar: string } | string

  /**
   * Additional fields to append to the global's field list.
   */
  extraFields?: GlobalConfig['fields']
}

const DEFAULT_DELIVERY_MODE = 'self-hosted' as const

const isMode =
  (target: 'saas' | 'self-hosted') =>
  (data: any, siblingData: any): boolean =>
    (siblingData?.mode ?? data?.mode ?? DEFAULT_DELIVERY_MODE) === target

/**
 * Creates the NotificationSettings global config with configurable options.
 *
 * The global stores the plugin's runtime configuration in the consumer's
 * database. It controls whether notifications are enabled, the delivery
 * mode, and the credentials for either the managed SaaS gateway or a
 * self-hosted infrastructure.
 *
 * @example
 * ```ts
 * // Default slug
 * const global = createNotificationSettingsGlobal()
 *
 * // Custom slug and admin group
 * const global = createNotificationSettingsGlobal({
 *   slug: 'notification-config',
 *   adminGroup: 'System',
 * })
 * ```
 */
export function createNotificationSettingsGlobal(
  options: NotificationSettingsOptions = {},
): GlobalConfig {
  const {
    slug = 'notification-settings',
    isAdmin,
    adminGroup = { en: 'Notifications', ar: 'الإشعارات' },
    extraFields = [],
  } = options

  const fallbackAdminCheck = isAdmin ?? createDefaultIsAdmin()

  return {
    slug,
    label: 'Notification Settings',

    // ------------------------------------------------------------------
    // Access Control — only authorized admins may read or modify settings.
    // ------------------------------------------------------------------
    access: {
      read: ({ req }) => isRequestAdmin(req, fallbackAdminCheck),
      update: ({ req }) => isRequestAdmin(req, fallbackAdminCheck),
    },

    // ------------------------------------------------------------------
    // Admin UI Configuration
    // ------------------------------------------------------------------
    admin: {
      group: adminGroup,
    },

    // ------------------------------------------------------------------
    // Fields
    // ------------------------------------------------------------------
    fields: [
      // ---- Master Toggle ----
      {
        name: 'enabled',
        type: 'checkbox',
        label: 'Enable Notifications',
        defaultValue: false,
        admin: {
          description:
            'Master switch. When disabled, all notification dispatches are silently skipped.',
        },
      },

      // ---- Delivery Mode ----
      {
        name: 'mode',
        type: 'select',
        label: 'Delivery Mode',
        defaultValue: DEFAULT_DELIVERY_MODE,
        options: [
          { label: 'Self-Hosted', value: 'self-hosted' },
          { label: 'Managed (SaaS — Early Access)', value: 'saas' },
        ],
        admin: {
          description:
            'Choose between your own self-hosted infrastructure (default, free & unlimited) or Bunyaan Managed Cloud (Early Access).',
        },
      },

      // ---- Dashboard / Usage Metrics UI ----
      {
        name: 'dashboardUI',
        type: 'ui',
        admin: {
          components: {
            Field: '@bunyaan/payload-realtime/client#NotificationDashboard',
          },
          condition: isMode('saas'),
        },
      },

      // ---- SaaS Fields (managed in Admin via NotificationDashboard; hidden from raw form to prevent duplicate unverified inputs) ----
      {
        name: 'tenantId',
        type: 'text',
        label: 'Tenant ID / Workspace ID',
        admin: {
          hidden: true,
          condition: isMode('saas'),
          description:
            'Your unique Tenant ID issued by bunyaan.io (populated via OAuth handshake or NotificationDashboard).',
        },
      },
      {
        name: 'saasApiKey',
        type: 'text',
        label: 'Subscription Key (API Key)',
        admin: {
          hidden: true,
          condition: isMode('saas'),
          description:
            'Your Managed Cloud Subscription Key from bunyaan.io (populated via handshake or NotificationDashboard).',
        },
      },
      {
        name: 'saasSecretKey',
        type: 'text',
        label: 'Subscription Secret Key',
        admin: {
          hidden: true,
          condition: isMode('saas'),
          description:
            'Your Subscription Secret Key from bunyaan.io used to HMAC-sign managed Socket, Push, Telegram & WhatsApp requests.',
        },
      },
      {
        name: 'saasPlan',
        type: 'text',
        label: 'Active Subscription Tier',
        defaultValue: 'Free',
        admin: {
          hidden: true,
          condition: isMode('saas'),
          description: 'Synchronized plan tier from bunyaan.io (Free, Starter, Growth, Pro).',
          readOnly: true,
        },
      },
      {
        name: 'saasStatus',
        type: 'select',
        label: 'Subscription Status',
        defaultValue: 'unconnected',
        options: [
          { label: 'Active', value: 'active' },
          { label: 'Trialing', value: 'trialing' },
          { label: 'Past Due', value: 'past_due' },
          { label: 'Canceled', value: 'canceled' },
          { label: 'Unconnected', value: 'unconnected' },
        ],
        admin: {
          hidden: true,
          condition: isMode('saas'),
          description: 'Synchronized billing status from bunyaan.io.',
          readOnly: true,
        },
      },

      // ---- Self-Hosted Fields (visible when mode = 'self-hosted') ----
      {
        name: 'wsHost',
        type: 'text',
        label: 'WebSocket Host',
        admin: {
          condition: isMode('self-hosted'),
          description:
            'The public domain or IP of your WebSocket server (e.g. Sockudo, Soketi, or custom server).',
        },
      },
      {
        name: 'wsPort',
        type: 'number',
        label: 'WebSocket Port',
        defaultValue: 6001,
        admin: {
          condition: isMode('self-hosted'),
        },
      },
      {
        name: 'wsAppId',
        type: 'text',
        label: 'WebSocket App ID',
        admin: {
          condition: isMode('self-hosted'),
          description: 'App ID configured on your WebSocket server (e.g. "app-id").',
        },
      },
      {
        name: 'wsAppKey',
        type: 'text',
        label: 'WebSocket App Key',
        admin: {
          condition: isMode('self-hosted'),
          description: 'The public key used by your frontend React app (e.g. "app-key").',
        },
      },
      {
        name: 'wsAppSecret',
        type: 'text',
        label: 'WebSocket App Secret',
        admin: {
          condition: isMode('self-hosted'),
          description:
            'The private secret used by the CMS backend to authenticate dispatches. Keep this safe!',
        },
      },
      {
        name: 'appriseUrl',
        type: 'text',
        label: 'Apprise Base URL',
        admin: {
          condition: isMode('self-hosted'),
          description: 'Base URL of your Apprise server (e.g. https://apprise.example.com).',
        },
      },
      {
        name: 'appriseConfigKey',
        type: 'text',
        label: 'Apprise Config Key',
        defaultValue: 'apprise',
        admin: {
          condition: isMode('self-hosted'),
          description:
            'The configuration key/ID configured on your Apprise server (used in /notify/{key}).',
        },
      },
      {
        name: 'appriseBearerToken',
        type: 'text',
        label: 'Apprise Bearer Token',
        admin: {
          condition: isMode('self-hosted'),
          description:
            'Optional. The Authorization Bearer token if your Apprise instance is secured.',
        },
      },
      {
        name: 'appriseTags',
        type: 'text',
        label: 'Apprise Tags',
        admin: {
          condition: isMode('self-hosted'),
          description:
            'Optional. Comma-separated list of tags to filter which services receive the notification.',
        },
      },
      {
        name: 'senderName',
        type: 'text',
        label: 'Default Sender / Brand Name',
        admin: {
          condition: isMode('self-hosted'),
          description:
            'Optional brand/sender name shown in emails, Web Push titles, and Telegram/WhatsApp envelopes. Auto-resolved from host Website Settings when omitted.',
        },
      },
      {
        type: 'collapsible',
        label: 'Brand Identity Overrides (Optional)',
        admin: {
          initCollapsed: true,
          condition: isMode('self-hosted'),
        },
        fields: [
          {
            name: 'brandDomain',
            type: 'text',
            label: 'Brand Domain / Website URL (Optional Override)',
            admin: {
              description:
                'Automatically resolved from NEXT_PUBLIC_SERVER_URL or host site settings. Override if notifications should link to another domain.',
            },
          },
          {
            name: 'brandLogoUrl',
            type: 'text',
            label: 'Brand Logo URL (Optional Override)',
            admin: {
              description:
                'Automatically resolved from Website Settings. Used in Email headers and Telegram/WhatsApp rich notifications.',
            },
          },
          {
            name: 'brandIconUrl',
            type: 'text',
            label: 'Brand Icon / Badge URL (Optional Override)',
            admin: {
              description:
                'Automatically resolved from Website Settings favicon. Used in Browser Web Push notifications.',
            },
          },
        ],
      },
      {
        type: 'collapsible',
        label: 'Real-Time WebSocket Options (Soketi / Pusher)',
        admin: {
          initCollapsed: true,
          condition: isMode('self-hosted'),
        },
        fields: [
          {
            name: 'wsEnabled',
            type: 'checkbox',
            label: 'Enable WebSocket Channel',
            defaultValue: true,
          },
          {
            name: 'wsForceTLS',
            type: 'checkbox',
            label: 'Force TLS (WSS / HTTPS)',
            defaultValue: false,
          },
          {
            name: 'wsCluster',
            type: 'text',
            label: 'Cluster (optional)',
            defaultValue: 'mt1',
          },
        ],
      },
      {
        type: 'collapsible',
        label: 'Email Channel Settings (Bring Your Own Adapter / Resend / Managed)',
        admin: {
          initCollapsed: true,
          condition: isMode('self-hosted'),
        },
        fields: [
          {
            name: 'emailEnabled',
            type: 'checkbox',
            label: 'Enable Email Channel',
            defaultValue: true,
          },
          {
            name: 'emailProvider',
            type: 'select',
            label: 'Email Provider',
            defaultValue: 'payload',
            options: [
              { label: 'Payload Email Adapter / Self-Hosted SMTP', value: 'payload' },
              { label: 'Resend API (Bring Your Own Resend Account)', value: 'resend' },
              { label: 'Apprise Email Gateway', value: 'apprise' },
              { label: 'Managed SaaS Cloud Email', value: 'saas' },
            ],
            admin: {
              description:
                'Choose whether transactional emails use your Payload SMTP/Nodemailer adapter, your own Resend API key, Apprise, or Managed SaaS Email.',
            },
          },
          {
            name: 'resendApiKey',
            type: 'text',
            label: 'Resend API Key',
            admin: {
              condition: (data, siblingData) =>
                (siblingData?.emailProvider ?? data?.emailProvider ?? 'payload') === 'resend',
              description:
                'Your Resend API key (e.g. re_123...). Falls back to process.env.RESEND_API_KEY when empty.',
            },
          },
          {
            name: 'emailFromAddress',
            type: 'email',
            label: 'From Email Address (Override)',
            admin: {
              description:
                'Optional sender email address override. Falls back to Payload email adapter configuration or Website Settings contact email.',
            },
          },
          {
            name: 'emailFromName',
            type: 'text',
            label: 'From Name (Override)',
            admin: {
              description: 'Optional display name used for outgoing transactional emails.',
            },
          },
          {
            name: 'emailReplyTo',
            type: 'email',
            label: 'Reply-To Email Address (Optional)',
            admin: {
              description: 'Optional reply-to address for outgoing transactional emails.',
            },
          },
        ],
      },
      {
        type: 'collapsible',
        label: 'SMS Channel Settings (Bring Your Own Twilio / Telnyx / Payload / Managed)',
        admin: {
          initCollapsed: true,
          condition: isMode('self-hosted'),
        },
        fields: [
          {
            name: 'smsEnabled',
            type: 'checkbox',
            label: 'Enable SMS Channel',
            defaultValue: true,
          },
          {
            name: 'smsProvider',
            type: 'select',
            label: 'SMS Provider',
            defaultValue: 'payload',
            options: [
              { label: 'Payload Adapter / Default (Twilio or Telnyx fallback)', value: 'payload' },
              { label: 'Twilio REST API (Bring Your Own Account)', value: 'twilio' },
              { label: 'Telnyx REST API (Bring Your Own Account)', value: 'telnyx' },
              { label: 'Apprise SMS Gateway', value: 'apprise' },
              { label: 'Managed SaaS Cloud SMS', value: 'saas' },
            ],
          },
          {
            name: 'twilioAccountSid',
            type: 'text',
            label: 'Twilio Account SID',
            admin: {
              condition: (data, siblingData) => {
                const p = siblingData?.smsProvider ?? data?.smsProvider ?? 'payload'
                return p === 'twilio' || p === 'payload'
              },
            },
          },
          {
            name: 'twilioAuthToken',
            type: 'text',
            label: 'Twilio Auth Token',
            admin: {
              condition: (data, siblingData) => {
                const p = siblingData?.smsProvider ?? data?.smsProvider ?? 'payload'
                return p === 'twilio' || p === 'payload'
              },
            },
          },
          {
            name: 'twilioFromNumber',
            type: 'text',
            label: 'Twilio From / Sender Number',
            admin: {
              condition: (data, siblingData) => {
                const p = siblingData?.smsProvider ?? data?.smsProvider ?? 'payload'
                return p === 'twilio' || p === 'payload'
              },
              description: 'E.164 phone number or alphanumeric Sender ID (e.g. +15551234567).',
            },
          },
          {
            name: 'telnyxApiKey',
            type: 'text',
            label: 'Telnyx API Key',
            admin: {
              condition: (data, siblingData) => {
                const p = siblingData?.smsProvider ?? data?.smsProvider ?? 'payload'
                return p === 'telnyx' || p === 'payload'
              },
              description: 'Your Telnyx v2 API Key (falls back to TELNYX_API_KEY env var).',
            },
          },
          {
            name: 'telnyxFromNumber',
            type: 'text',
            label: 'Telnyx From / Sender Number',
            admin: {
              condition: (data, siblingData) => {
                const p = siblingData?.smsProvider ?? data?.smsProvider ?? 'payload'
                return p === 'telnyx' || p === 'payload'
              },
              description:
                'E.164 phone number or alphanumeric Sender ID configured in Telnyx (falls back to TELNYX_FROM_NUMBER env var).',
            },
          },
        ],
      },
      {
        type: 'collapsible',
        label: 'Web Push Notifications (VAPID)',
        admin: {
          initCollapsed: true,
          condition: isMode('self-hosted'),
        },
        fields: [
          {
            name: 'pushEnabled',
            type: 'checkbox',
            label: 'Enable Browser Web Push Channel',
            defaultValue: true,
          },
          {
            name: 'vapidPublicKey',
            type: 'text',
            label: 'VAPID Public Key',
            admin: {
              description:
                'URL-safe Base64 EC P-256 public key for navigator.serviceWorker pushManager.subscribe().',
            },
          },
          {
            name: 'vapidPrivateKey',
            type: 'text',
            label: 'VAPID Private Key',
            admin: {
              description:
                'URL-safe Base64 EC P-256 private key used by the server to sign push requests.',
            },
          },
          {
            name: 'vapidSubject',
            type: 'text',
            label: 'VAPID Subject',
            defaultValue: 'mailto:admin@example.com',
            admin: {
              description: 'Contact URI included in VAPID JWT claims (mailto: or https://).',
            },
          },
        ],
      },
      {
        type: 'collapsible',
        label: 'Messaging Apps (WhatsApp, Telegram & Apprise)',
        admin: {
          initCollapsed: true,
          condition: isMode('self-hosted'),
        },
        fields: [
          {
            name: 'appriseEnabled',
            type: 'checkbox',
            label: 'Enable Apprise Gateway',
            defaultValue: true,
          },
          {
            name: 'whatsappEnabled',
            type: 'checkbox',
            label: 'Enable WhatsApp Channel',
            defaultValue: true,
          },
          {
            name: 'whatsappTag',
            type: 'text',
            label: 'Apprise WhatsApp Tag',
            defaultValue: 'whatsapp',
            admin: {
              description: 'Tag configured in your Apprise config for WhatsApp delivery.',
            },
          },
          {
            name: 'whatsappTargetUrl',
            type: 'text',
            label: 'Apprise Stateless WhatsApp URL (Optional)',
            admin: {
              description:
                'Optional Apprise URL (e.g. whatsapps://...) used when no Apprise Config Key is set.',
            },
          },
          {
            name: 'whatsappTemplateId',
            type: 'text',
            label: 'Default WhatsApp Template ID (Optional)',
          },
          {
            name: 'telegramEnabled',
            type: 'checkbox',
            label: 'Enable Telegram Channel',
            defaultValue: true,
          },
          {
            name: 'telegramTag',
            type: 'text',
            label: 'Apprise Telegram Tag',
            defaultValue: 'telegram',
            admin: {
              description: 'Tag configured in your Apprise config for Telegram delivery.',
            },
          },
          {
            name: 'telegramBotToken',
            type: 'text',
            label: 'Telegram Bot Token (Direct API Fallback)',
            admin: {
              description:
                'Optional direct Telegram Bot API token if not routing through Apprise or SaaS Gateway.',
            },
          },
          {
            name: 'telegramBotUsername',
            type: 'text',
            label: 'Telegram Bot Username (Optional)',
            admin: {
              description:
                'Bot username without @ (e.g. MyBrandBot) used by <ConnectTelegramButton /> for deep-link customer onboarding in self-hosted mode.',
            },
          },
          {
            name: 'telegramChatId',
            type: 'text',
            label: 'Default Telegram Chat / Channel ID',
          },
        ],
      },

      // ---- Extra fields injected by consumer ----
      ...extraFields,
    ],
  }
}

// ── Legacy export for backward compatibility ─────────────────────────────────

/**
 * Default NotificationSettings global with standard slug and admin group.
 * @deprecated Use `createNotificationSettingsGlobal(options)` instead
 *   to configure the slug, admin group, and extra fields.
 */
export const NotificationSettings: GlobalConfig = createNotificationSettingsGlobal()
