import { defineConfig } from 'tsup'
import process from 'node:process'
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

// Entry points that need 'use client' directive
const clientEntries = {
  // Aggregated client export
  client: 'src/exports/client.ts',
  // React hooks & context (frontend, no Payload dependency)
  react: 'src/exports/react.ts',
  // Admin exports
  admin: 'src/exports/admin.ts',
  'admin/AlertCard': 'src/admin/AlertCard.tsx',
  'admin/AlertsWidget': 'src/admin/AlertsWidget.tsx',
  'admin/AlertsPageView': 'src/admin/AlertsPageView.tsx',
  'admin/AlertsPagination': 'src/admin/AlertsPagination.tsx',
  'admin/AlertsSkeleton': 'src/admin/AlertsSkeleton.tsx',
  'admin/NotificationBellAction': 'src/admin/NotificationBellAction.tsx',
  'admin/UserPickerField': 'src/admin/UserPickerField.tsx',
  'admin/UsageAnalyticsPageView': 'src/admin/UsageAnalyticsPageView.tsx',
  // Individual components
  'components/AdminLiveToast': 'src/components/AdminLiveToast.tsx',
  'components/RealtimeToastListener': 'src/components/RealtimeToastListener.tsx',
  'components/NotificationDashboard': 'src/components/NotificationDashboard/index.tsx',
  'components/PushNotificationToggle': 'src/components/PushNotificationToggle.tsx',
  'components/NotificationPreferencesForm': 'src/components/NotificationPreferencesForm.tsx',
  'components/NotificationBell': 'src/components/NotificationBell.tsx',
  'components/ConnectTelegramButton': 'src/components/ConnectTelegramButton.tsx',
  // Individual realtime hooks
  'realtime/NotificationProvider': 'src/realtime/NotificationProvider.tsx',
  'realtime/LiveIndicator': 'src/realtime/LiveIndicator.tsx',
  'realtime/usePushSubscription': 'src/realtime/usePushSubscription.ts',
}

// Server-side entry points (no 'use client')
const serverEntries = {
  index: 'src/index.ts',
  // Dispatcher
  'dispatcher/notify': 'src/dispatcher/notify.ts',
  'dispatcher/dispatchEvent': 'src/dispatcher/dispatchEvent.ts',
  'dispatcher/saasGateway': 'src/dispatcher/saasGateway.ts',
  // Channels
  'channels/email': 'src/channels/email.ts',
  'channels/sms': 'src/channels/sms.ts',
  'channels/realtime': 'src/channels/realtime.ts',
  'channels/database': 'src/channels/database.ts',
  'channels/alerts': 'src/channels/alerts.ts',
  'channels/push': 'src/channels/push.ts',
  'channels/apprise': 'src/channels/apprise.ts',
  // Templates
  'templates/compiler': 'src/templates/compiler.ts',
  'templates/defaultContent': 'src/templates/defaultContent.ts',
  // Presets & Services
  'presets/index': 'src/presets/index.ts',
  'services/channelRouter': 'src/services/channelRouter.ts',
  'services/managedQuota': 'src/services/managedQuota.ts',
  'webhooks/outboundWebhook': 'src/webhooks/outboundWebhook.ts',
  // Hooks
  'hooks/createAfterChangeHook': 'src/hooks/createAfterChangeHook.ts',
  'hooks/createAfterDeleteHook': 'src/hooks/createAfterDeleteHook.ts',
  // Collections & Globals
  'collections/NotificationPreferences': 'src/collections/NotificationPreferences.ts',
  'collections/RealtimeLogs': 'src/collections/RealtimeLogs.ts',
  'collections/Alerts': 'src/collections/Alerts.ts',
  'collections/PushSubscriptions': 'src/collections/PushSubscriptions.ts',
  'globals/NotificationSettings': 'src/globals/NotificationSettings.ts',
  'globals/NotificationAnalytics': 'src/globals/NotificationAnalytics.ts',
  // Actions
  'actions/alerts': 'src/actions/alerts.action.ts',
  // Admin server components
  'admin/AlertsPageViewServer': 'src/admin/AlertsPageViewServer.tsx',
  'admin/UsageAnalyticsViewServer': 'src/admin/UsageAnalyticsViewServer.tsx',
  // Registry
  'registry/eventRegistry': 'src/registry/eventRegistry.ts',
  'registry/adminEvents': 'src/registry/adminEvents.ts',
  // Utils
  'utils/config': 'src/utils/config.ts',
  'utils/logger': 'src/utils/logger.ts',
  'utils/settings': 'src/utils/settings.ts',
  // RSC
  rsc: 'src/exports/rsc.ts',
}

const baseExternal = [
  // Peer dependencies — never bundle these
  'react',
  'react-dom',
  'next',
  'next/headers',
  'next/link',
  'next/navigation',
  'payload',
  '@payloadcms/ui',
  '@payloadcms/next',
  '@payloadcms/next/templates',
  '@payloadcms/richtext-lexical',
  'only-server',
  // Runtime dependencies — bundled separately
  'pusher-js',
  'qs-esm',
  // Node.js built-ins
  'fs',
  'path',
  'url',
  'crypto',
  'net',
  'tls',
  'node:fs',
  'node:path',
  'node:url',
  'node:crypto',
  'node:net',
  'node:tls',
  // Host app config alias — must stay external
  '@payload-config',
]

export default defineConfig([
  // ─── Server-side entries ──────────────────────────────────────────────────
  // First run also cleans dist/; splitting enabled for smaller shared chunks.
  {
    entry: serverEntries,
    format: ['esm'],
    dts: true,
    splitting: true,
    treeshake: true,
    sourcemap: true,
    minify: false,
    clean: true,
    external: baseExternal,
    esbuildOptions(options) {
      options.jsx = 'automatic'
    },
  },

  // ─── Client-side entries ──────────────────────────────────────────────────
  // Splitting disabled to preserve 'use client' in entry files.
  {
    entry: clientEntries,
    format: ['esm'],
    dts: true,
    splitting: false,
    treeshake: true,
    sourcemap: true,
    minify: false,
    clean: false,
    external: baseExternal,
    esbuildOptions(options) {
      options.jsx = 'automatic'
    },
    async onSuccess() {
      const addUseClient = (dir: string) => {
        for (const file of readdirSync(dir)) {
          const fullPath = join(dir, file)
          const stat = statSync(fullPath)
          if (stat.isDirectory()) {
            addUseClient(fullPath)
          } else if (file.endsWith('.js') && !file.includes('chunk-')) {
            const content = readFileSync(fullPath, 'utf8')
            if (!content.startsWith('"use client"') && !content.startsWith("'use client'")) {
              writeFileSync(fullPath, '"use client";\n' + content)
            }
          }
        }
      }

      // Only process client entry files / directories
      const clientTargets = [
        'dist/client.js',
        'dist/react.js',
        'dist/admin.js',
        'dist/admin',
        'dist/components',
        'dist/realtime',
      ]
      for (const target of clientTargets) {
        const fullPath = join(process.cwd(), target)
        try {
          const stat = statSync(fullPath)
          if (stat.isDirectory()) {
            addUseClient(fullPath)
          } else if (stat.isFile() && fullPath.endsWith('.js')) {
            const content = readFileSync(fullPath, 'utf8')
            if (!content.startsWith('"use client"') && !content.startsWith("'use client'")) {
              writeFileSync(fullPath, '"use client";\n' + content)
            }
          }
        } catch {
          // Path doesn't exist yet, skip
        }
      }
    },
  },
])
