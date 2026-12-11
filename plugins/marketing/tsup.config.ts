import { defineConfig } from 'tsup'

// Entry points that need 'use client' directive
const clientEntries = {
  client: 'src/client.ts',
  'components/AnnouncementBar': 'src/components/AnnouncementBar.tsx',
  'components/CountdownTimer': 'src/components/CountdownTimer.tsx',
  'admin/send-newsletter/NewsletterSender': 'src/admin/send-newsletter/NewsletterSender.tsx',
  'admin/vouchers/VoucherCodeField': 'src/admin/vouchers/VoucherCodeField.tsx',
  'admin/vouchers/VoucherCurrencyGuidance': 'src/admin/vouchers/VoucherCurrencyGuidance.tsx',
  'blocks/subscription-block/SubscriptionBlock':
    'src/blocks/subscription-block/SubscriptionBlock.tsx',
  'blocks/subscription-block/SubscriptionForm':
    'src/blocks/subscription-block/SubscriptionForm.tsx',
  'blocks/adsense-block/AdsenseBlock': 'src/blocks/adsense-block/AdsenseBlock.tsx',
}

// Server-side entry points (no 'use client')
const serverEntries = {
  index: 'src/index.ts',
  'actions/index': 'src/actions/index.ts',
  options: 'src/options.ts',
  'blocks/subscription-block/config': 'src/blocks/subscription-block/config.ts',
  'blocks/adsense-block/config': 'src/blocks/adsense-block/config.ts',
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
  '@payloadcms/richtext-lexical',
  'lucide-react',
  'react-icons',
  // Workspace dependencies
  '@bunyaan/payload-categorization',
  // Node.js built-ins
  'fs',
  'path',
  'url',
  // Host app config alias — must stay external so it resolves in the host
  '@payload-config',
]

export default defineConfig([
  // Server-side entries (first run cleans, splitting enabled for smaller bundles)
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
  // Client-side entries (no splitting to preserve 'use client' directive)
  {
    entry: clientEntries,
    format: ['esm'],
    dts: true,
    splitting: false, // Keep 'use client' in entry files
    treeshake: true,
    sourcemap: true,
    minify: false,
    clean: false,
    external: baseExternal,
    esbuildOptions(options) {
      options.jsx = 'automatic'
      // Add 'use client' banner at esbuild level
      options.banner = {
        js: '"use client";',
      }
    },
    // Use onSuccess to prepend 'use client' after build completes
    async onSuccess() {
      const { readFileSync, writeFileSync, readdirSync, statSync } = await import('fs')
      const { join } = await import('path')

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

      // Only process client entry directories
      const clientDirs = ['dist/client.js', 'dist/components', 'dist/admin', 'dist/blocks']
      for (const target of clientDirs) {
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
          // Path doesn't exist, skip
        }
      }
    },
  },
])
