import { defineConfig } from 'tsup'

// Client-side entry points (need 'use client' directive)
const clientEntries = {
  client: 'src/client.ts',
  'listeners/index': 'src/listeners/index.ts',
  'components/GamificationProgress': 'src/components/GamificationProgress.tsx',
}

// Server-side entry points (no 'use client')
const serverEntries = {
  index: 'src/index.ts',
  'actions/index': 'src/actions/index.ts',
}

const baseExternal = [
  // Peer dependencies — never bundle these
  'react',
  'react-dom',
  'next',
  'next/headers',
  'payload',
  '@payloadcms/ui',
  'lucide-react',
  'react-icons',
  // Node.js built-ins
  'fs',
  'path',
  'url',
  // Host app config alias — must stay external so it resolves in the host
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
      options.banner = {
        js: '"use client";',
      }
    },
    async onSuccess() {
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

      const clientTargets = [
        join(process.cwd(), 'dist/client.js'),
        join(process.cwd(), 'dist/listeners'),
        join(process.cwd(), 'dist/components'),
      ]

      for (const target of clientTargets) {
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
