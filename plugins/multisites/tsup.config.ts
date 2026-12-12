import { defineConfig } from 'tsup'
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'

// Client-side entry points (need 'use client' directive)
const clientEntries = {
  client: 'src/export/client.ts',
  admin: 'src/export/admin.ts',
  // Individual admin views
  'admin/views/NetworkDashboardView': 'src/admin/views/NetworkDashboardView.tsx',
  'admin/views/SiteDetailView': 'src/admin/views/SiteDetailView.tsx',
  'admin/views/EventsFeedView': 'src/admin/views/EventsFeedView.tsx',
  'admin/views/SecurityCenterView': 'src/admin/views/SecurityCenterView.tsx',
  // Individual admin components
  'admin/components/NetworkNavLink': 'src/admin/components/NetworkNavLink.tsx',
  'admin/components/NetworkOverviewWidget': 'src/admin/components/NetworkOverviewWidget.tsx',
  'admin/components/ClipboardTextField': 'src/admin/components/ClipboardTextField.tsx',
  'admin/components/HubPairingPanel': 'src/admin/components/HubPairingPanel.tsx',
  'admin/components/AgentPairingPanel': 'src/admin/components/AgentPairingPanel.tsx',
}

// Server-side entry points (no 'use client')
const serverEntries = {
  index: 'src/export/index.ts',
  server: 'src/export/server.ts',
  testing: 'src/export/testing.ts',
}

const baseExternal = [
  // Peer dependencies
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
  // Sibling plugin
  '@bunyaan/payload-realtime',
  // Dependencies
  'pusher-js',
  'zod',
  // Optional dependencies
  'ioredis',
  // Node.js built-ins
  'fs',
  'path',
  'url',
  'crypto',
  'tls',
  'node:fs',
  'node:path',
  'node:url',
  'node:crypto',
  'node:tls',
  // Host app config alias
  '@payload-config',
  // SCSS files (shipped separately, not bundled)
  /\.scss$/,
]

export default defineConfig([
  // Server-side entries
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

  // Client-side entries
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

      // Process client entry files and directories
      const clientTargets = ['dist/client.js', 'dist/admin.js', 'dist/admin']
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
