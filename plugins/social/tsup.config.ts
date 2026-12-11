import { defineConfig } from 'tsup'

// ─── Client-side entry points (need 'use client' directive) ───────────────────
const clientEntries = {
  // Barrel client export (components + hooks)
  'exports/client': 'src/exports/client.ts',
  // Individual components for tree-shakeable imports
  'components/ComposeReply': 'src/components/ComposeReply.tsx',
  'components/ComposeReview': 'src/components/ComposeReview.tsx',
  'components/Favourite': 'src/components/Favourite.tsx',
  'components/LikeDislike': 'src/components/LikeDislike.tsx',
  'components/Rating': 'src/components/Rating.tsx',
  'components/RatingSummary': 'src/components/RatingSummary.tsx',
  'components/ReplyCard': 'src/components/ReplyCard.tsx',
  'components/ReviewCard': 'src/components/ReviewCard.tsx',
  'components/ReviewsSection': 'src/components/ReviewsSection.tsx',
  'components/Share': 'src/components/Share.tsx',
  'components/TestimonialForm': 'src/components/TestimonialForm.tsx',
  'components/Testimonials': 'src/components/Testimonials.tsx',
  // Admin UI components (also need 'use client')
  'admin/SocialStatusWidget': 'src/admin/SocialStatusWidget.tsx',
  'admin/ReviewModerationView': 'src/admin/ReviewModerationView.tsx',
}

// ─── Server-side entry points (no 'use client') ───────────────────────────────
const serverEntries = {
  index: 'src/index.ts',
  'exports/admin': 'src/exports/admin.ts',
}

// ─── External packages — never bundled ───────────────────────────────────────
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
  // Node.js built-ins
  'fs',
  'path',
  'url',
  // Host app config alias
  '@payload-config',
]

export default defineConfig([
  // ── Server-side build ──────────────────────────────────────────────────────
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

  // ── Client-side build ─────────────────────────────────────────────────────
  {
    entry: clientEntries,
    format: ['esm'],
    dts: true,
    splitting: false, // No splitting — preserves 'use client' in entry files
    treeshake: true,
    sourcemap: true,
    minify: false,
    clean: false, // Don't wipe server output
    external: baseExternal,
    esbuildOptions(options) {
      options.jsx = 'automatic'
      // Inject 'use client' at esbuild level for all client entries
      options.banner = {
        js: '"use client";',
      }
    },
    async onSuccess() {
      // Verify 'use client' is present in all client .js output files
      const { readFileSync, writeFileSync, readdirSync, statSync } = await import('fs')
      const { join } = await import('path')

      const ensureUseClient = (dir: string) => {
        for (const file of readdirSync(dir)) {
          const fullPath = join(dir, file)
          const stat = statSync(fullPath)
          if (stat.isDirectory()) {
            ensureUseClient(fullPath)
          } else if (file.endsWith('.js') && !file.includes('chunk-')) {
            const content = readFileSync(fullPath, 'utf8')
            if (!content.startsWith('"use client"') && !content.startsWith("'use client'")) {
              writeFileSync(fullPath, '"use client";\n' + content)
            }
          }
        }
      }

      const clientOutputDirs = [
        join(process.cwd(), 'dist/exports/client.js'),
        join(process.cwd(), 'dist/components'),
        join(process.cwd(), 'dist/admin'),
      ]

      for (const target of clientOutputDirs) {
        try {
          const stat = statSync(target)
          if (stat.isDirectory()) {
            ensureUseClient(target)
          } else if (stat.isFile() && target.endsWith('.js')) {
            const content = readFileSync(target, 'utf8')
            if (!content.startsWith('"use client"') && !content.startsWith("'use client'")) {
              writeFileSync(target, '"use client";\n' + content)
            }
          }
        } catch {
          // Path doesn't exist yet — skip
        }
      }
    },
  },
])
