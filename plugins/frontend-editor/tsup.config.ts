import { defineConfig } from 'tsup'

const sharedExternal = [
  'payload',
  'next',
  'next/image',
  'next/navigation',
  'react',
  'react-dom',
  '@payloadcms/ui',
  'lucide-react',
  'react-icons',
  'sonner',
]

export default defineConfig([
  // ── 1. Server bundle — plugin factory, endpoints, types ───────────────────
  {
    entry: { index: 'src/index.ts' },
    format: ['esm'],
    dts: true,
    splitting: false,
    sourcemap: true,
    clean: true,
    treeshake: true,
    external: sharedExternal,
    esbuildOptions(options) {
      options.jsx = 'automatic'
    },
    outDir: 'dist',
  },

  // ── 2. Field factory — server-safe Payload field builder ──────────────────
  {
    entry: { 'editableImage.field': 'src/editableImage.field.ts' },
    format: ['esm'],
    dts: true,
    splitting: false,
    sourcemap: true,
    clean: false,
    treeshake: true,
    external: sharedExternal,
    outDir: 'dist',
  },

  // ── 3. Client bundle — React components and context provider ─────────────
  // 'use client' is injected via post-build script (scripts/add-use-client.mjs)
  // because esbuild cannot reliably place the directive before ESM imports.
  {
    entry: { client: 'src/client.ts' },
    format: ['esm'],
    dts: true,
    splitting: false,
    sourcemap: true,
    clean: false,
    treeshake: true,
    external: sharedExternal,
    esbuildOptions(options) {
      options.jsx = 'automatic'
    },
    outDir: 'dist',
  },
])
