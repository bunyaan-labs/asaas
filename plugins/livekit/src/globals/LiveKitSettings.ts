import type { GlobalConfig } from 'payload'
import { defaultIsAdmin } from '../config'
import {
  encryptLiveKitSecret,
  isMaskedSecret,
  maskLiveKitSecret,
  tryDecryptLiveKitSecret,
} from '../security/secrets'
import type { LiveKitRoleCheck } from '../types'

const SECRET_FIELDS = ['apiSecret', 'webhookSecret', 'egressS3SecretKey'] as const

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
      description: 'Configure LiveKit server credentials, egress recording, and webhook.',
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
        type: 'collapsible',
        label: 'Server Connection',
        admin: { initCollapsed: false },
        fields: [
          {
            name: 'serverUrl',
            type: 'text',
            label: 'LiveKit Server URL',
            admin: {
              description:
                'wss://project.livekit.cloud or your self-hosted instance. Overrides LIVEKIT_URL env var.',
              placeholder: 'wss://your-app.livekit.cloud',
            },
          },
          {
            name: 'apiKey',
            type: 'text',
            label: 'API Key',
            admin: {
              description: 'Overrides LIVEKIT_API_KEY env var.',
            },
          },
          {
            name: 'apiSecret',
            type: 'text',
            label: 'API Secret',
            admin: {
              description: 'Overrides LIVEKIT_API_SECRET env var. Stored encrypted (AES-256-GCM).',
            },
          },
          {
            name: 'webhookSecret',
            type: 'text',
            label: 'Webhook Secret',
            admin: {
              description:
                'Used to verify HMAC signatures on incoming LiveKit webhook events. Overrides LIVEKIT_WEBHOOK_SECRET env var. Stored encrypted (AES-256-GCM).',
            },
          },
        ],
      },
      {
        type: 'collapsible',
        label: 'Egress / Cloud Recording',
        admin: { initCollapsed: true },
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
