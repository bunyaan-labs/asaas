import { defineConfig } from 'tsup'

// Server-side entry points (no 'use client')
const serverEntries = {
  index: 'src/index.ts',
}

// Client-side entry points (need 'use client')
const clientEntries = {
  client: 'src/client.ts',
  'admin/CategoriesHierarchyView': 'src/admin/CategoriesHierarchyView.tsx',
  'admin/CategorySelectField': 'src/admin/CategorySelectField.tsx',
  'admin/TagField': 'src/admin/TagField.tsx',
}

const baseExternal = [
  // Peer dependencies - don't bundle these
  'react',
  'react-dom',
  'next',
  'next/headers',
  'next/link',
  'payload',
  '@payloadcms/ui',
  // Node.js built-ins
  'fs',
  'path',
  'url',
  // Host app config alias — must stay external so it resolves in host
  '@payload-config',
]

export default defineConfig([
  // Server-side entries (first run cleans)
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
      // Preserve JSX for Next.js to handle
      options.jsx = 'automatic'
    },
  },
  // Client-side entries (no splitting to preserve 'use client' directive)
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
      const clientDirs = ['dist/client.js', 'dist/admin']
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
