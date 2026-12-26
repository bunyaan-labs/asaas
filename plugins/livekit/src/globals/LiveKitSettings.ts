import type { GlobalConfig } from 'payload'
import { defaultIsAdmin } from '../config'
import {
  encryptLiveKitSecret,
  isMaskedSecret,
  maskLiveKitSecret,
  tryDecryptLiveKitSecret,
} from '../security/secrets'
import type { LiveKitRoleCheck, LiveKitServiceMode } from '../types'

const SECRET_FIELDS = [
  'apiSecret',
  'webhookSecret',
  'egressS3SecretKey',
  'managedSecretKey',
  'managedWebhookSecret',
] as const

const DEFAULT_SERVICE_MODE: LiveKitServiceMode = 'self-hosted'

const getSelectedMode = (data: any, siblingData: any): LiveKitServiceMode => {
  const raw = siblingData?.mode ?? data?.mode ?? DEFAULT_SERVICE_MODE
  return raw === 'self-hosted' || raw === 'third-party' || raw === 'managed'
    ? raw
    : DEFAULT_SERVICE_MODE
}

const isMode =
  (target: LiveKitServiceMode) =>
  (data: any, siblingData: any): boolean =>
    getSelectedMode(data, siblingData) === target

const isCustomServerMode = (data: any, siblingData: any): boolean => {
  const m = getSelectedMode(data, siblingData)
  return m === 'self-hosted' || m === 'third-party'
}

function safeMask(value: unknown): string {
  if (typeof value !== 'string' || !value) return ''
  try {
    return maskLiveKitSecret(tryDecryptLiveKitSecret(value))
  } catch {
    return '••••••••'
  }
}

export interface CreateLiveKitSettingsOptions {
  isAdmin?: LiveKitRoleCheck
}

export function createLiveKitSettingsGlobal(
  options: CreateLiveKitSettingsOptions = {},
): GlobalConfig {
  const isAdmin = options.isAdmin ?? defaultIsAdmin

  return {
    slug: 'livekit-settings',
    label: 'LiveKit Settings',
    admin: {
      group: 'Settings',
      description:
        'Choose your LiveKit service provider (Self-Hosted, Third-Party LiveKit, or Bunyaan Managed Service) and configure encrypted server & recording credentials.',
    },
    access: {
      read: ({ req: { user } }) => isAdmin(user),
      update: ({ req: { user } }) => isAdmin(user),
    },
    hooks: {
      beforeChange: [
        ({ data, originalDoc }) => {
          if (!data) return data
          const next: Record<string, any> = { ...data }
          for (const key of SECRET_FIELDS) {
            const val = next[key]
            if (typeof val !== 'string') continue
            if (isMaskedSecret(val)) {
              next[key] = originalDoc?.[key] ?? ''
            } else if (val.trim().length > 0) {
              next[key] = encryptLiveKitSecret(val)
            }
          }
          return next
        },
      ],
      afterRead: [
        ({ doc, req }) => {
          if (!doc || req?.context?.internalLiveKitRead) return doc
          for (const key of SECRET_FIELDS) {
            if (typeof doc[key] === 'string' && doc[key].length > 0) {
              doc[key] = safeMask(doc[key])
            }
          }
          return doc
        },
      ],
    },
    fields: [
      {
        name: 'enabled',
        type: 'checkbox',
        label: 'Enable LiveKit',
        defaultValue: true,
        admin: {
          description: 'Master switch — disabling rejects new room joins.',
        },
      },
      {
        name: 'mode',
        type: 'select',
        label: 'LiveKit Service Mode',
        defaultValue: DEFAULT_SERVICE_MODE,
        options: [
          { label: 'Self-Hosted LiveKit Server', value: 'self-hosted' },
          { label: 'Third-Party LiveKit Service (e.g. LiveKit Cloud)', value: 'third-party' },
          { label: 'Bunyaan Managed Service (Coming Soon)', value: 'managed' },
        ],
        admin: {
          description:
            'Choose between your own self-hosted LiveKit server, a third-party LiveKit provider (such as LiveKit Cloud), or Bunyaan Managed LiveKit Service (Coming Soon).',
        },
      },
      {
        name: 'managedServiceUI',
        type: 'ui',
        admin: {
          components: {
            Field: '@bunyaan/payload-livekit/client#LiveKitManagedDashboard',
          },
          condition: isMode('managed'),
        },
      },
      // ---- Hidden future-ready Bunyaan Managed fields ----
      {
        name: 'managedTenantId',
        type: 'text',
        label: 'Managed Tenant ID',
        admin: {
          hidden: true,
          condition: isMode('managed'),
          description: 'Tenant ID issued by bunyaan.io once Managed LiveKit launches.',
        },
      },
      {
        name: 'managedServerUrl',
        type: 'text',
        label: 'Managed LiveKit Server URL',
        admin: {
          hidden: true,
          readOnly: true,
          condition: isMode('managed'),
          description: 'Provisioned WebRTC server URL from Bunyaan Managed LiveKit.',
        },
      },
      {
        name: 'managedApiKey',
        type: 'text',
        label: 'Managed API Key',
        admin: {
          hidden: true,
          condition: isMode('managed'),
          description: 'API Key issued by Bunyaan Managed LiveKit.',
        },
      },
      {
        name: 'managedSecretKey',
        type: 'text',
        label: 'Managed Secret Key',
        admin: {
          hidden: true,
          condition: isMode('managed'),
          description: 'API Secret issued by Bunyaan Managed LiveKit. Stored encrypted (AES-256-GCM).',
        },
      },
      {
        name: 'managedWebhookSecret',
        type: 'text',
        label: 'Managed Webhook Secret',
        admin: {
          hidden: true,
          condition: isMode('managed'),
          description: 'Webhook secret for Bunyaan Managed LiveKit. Stored encrypted (AES-256-GCM).',
        },
      },
      {
        name: 'managedPlan',
        type: 'text',
        label: 'Managed Subscription Tier',
        defaultValue: 'Free',
        admin: {
          hidden: true,
          readOnly: true,
          condition: isMode('managed'),
          description: 'Synchronized plan tier from bunyaan.io.',
        },
      },
      {
        name: 'managedStatus',
        type: 'select',
        label: 'Managed Subscription Status',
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
          readOnly: true,
          condition: isMode('managed'),
          description: 'Synchronized billing status from bunyaan.io.',
        },
      },
      {
        type: 'collapsible',
        label: 'Server Connection',
        admin: {
          initCollapsed: false,
          condition: isCustomServerMode,
        },
        fields: [
          {
            name: 'providerName',
            type: 'text',
            label: 'Provider Name (Optional)',
            admin: {
              condition: isMode('third-party'),
              placeholder: 'LiveKit Cloud',
              description:
                'Optional label for your third-party LiveKit provider (e.g. LiveKit Cloud).',
            },
          },
          {
            name: 'serverUrl',
            type: 'text',
            label: 'LiveKit Server URL',
            admin: {
              description:
                'WebSocket URL for your self-hosted LiveKit server (e.g. wss://livekit.yourdomain.com or ws://localhost:7880) or third-party provider (e.g. wss://your-project.livekit.cloud).',
              placeholder: 'wss://your-app.livekit.cloud',
            },
          },
          {
            name: 'apiKey',
            type: 'text',
            label: 'API Key',
            admin: {
              description: 'LiveKit API Key issued by your LiveKit server or provider.',
            },
          },
          {
            name: 'apiSecret',
            type: 'text',
            label: 'API Secret',
            admin: {
              description: 'LiveKit API Secret. Stored encrypted at rest (AES-256-GCM).',
            },
          },
          {
            name: 'webhookSecret',
            type: 'text',
            label: 'Webhook Secret',
            admin: {
              description:
                'Used to verify HMAC signatures on incoming LiveKit webhook events. Stored encrypted at rest (AES-256-GCM).',
            },
          },
        ],
      },
      {
        type: 'collapsible',
        label: 'Egress / Cloud Recording',
        admin: {
          initCollapsed: true,
          condition: isCustomServerMode,
        },
        fields: [
          {
            name: 'egressS3Bucket',
            type: 'text',
            label: 'S3 / R2 Bucket Name',
          },
          {
            name: 'egressS3Region',
            type: 'text',
            label: 'Region',
            defaultValue: 'us-east-1',
          },
          {
            name: 'egressS3Endpoint',
            type: 'text',
            label: 'Custom Endpoint (Cloudflare R2, MinIO…)',
            admin: { description: 'Leave blank for standard AWS S3.' },
          },
          {
            name: 'egressS3AccessKey',
            type: 'text',
            label: 'Access Key',
          },
          {
            name: 'egressS3SecretKey',
            type: 'text',
            label: 'Secret Key',
            admin: { description: 'Stored encrypted (AES-256-GCM).' },
          },
          {
            name: 'egressPathPrefix',
            type: 'text',
            label: 'Path Prefix',
            defaultValue: 'recordings/',
            admin: { description: 'All recordings are stored under this S3 prefix.' },
          },
        ],
      },
    ],
  }
}

export const LiveKitSettings: GlobalConfig = createLiveKitSettingsGlobal()
