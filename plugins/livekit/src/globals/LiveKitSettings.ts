import type { GlobalConfig } from 'payload'

export const LiveKitSettings: GlobalConfig = {
  slug: 'livekit-settings',
  label: 'LiveKit Settings',
  admin: {
    group: 'Settings',
    description: 'Configure LiveKit server credentials, egress recording, and webhook.',
  },
  access: {
    read: ({ req: { user } }) => !!user,
    update: ({ req: { user } }) => !!user,
  },
  fields: [
    {
      name: 'enabled',
      type: 'checkbox',
      label: 'Enable LiveKit',
      defaultValue: true,
      admin: {
        description: 'Master switch — disabling hides all LiveKit UI from the admin panel.',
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
            description: 'Overrides LIVEKIT_API_SECRET env var. Stored encrypted.',
          },
        },
        {
          name: 'webhookSecret',
          type: 'text',
          label: 'Webhook Secret',
          admin: {
            description:
              'Used to verify HMAC signatures on incoming LiveKit webhook events. Overrides LIVEKIT_WEBHOOK_SECRET env var.',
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
          admin: { description: 'Stored encrypted.' },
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
