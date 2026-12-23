import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tsconfigPaths from 'vite-tsconfig-paths'
import path from 'path'

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  resolve: {
    alias: [
      { find: /^.*\.css$/, replacement: path.resolve(__dirname, './src/test/styleMock.js') },
      { find: '@payload-config', replacement: path.resolve(__dirname, './src/payload.config.ts') },
      { find: 'next/headers', replacement: path.resolve(__dirname, './node_modules/next/headers.js') },
      {
        find: 'next/navigation',
        replacement: path.resolve(__dirname, './node_modules/next/navigation.js'),
      },
      {
        find: '@bunyaan/payload-marketing/options',
        replacement: path.resolve(__dirname, '../../plugins/marketing/src/options.ts'),
      },
      {
        find: '@bunyaan/payload-categorization/client',
        replacement: path.resolve(__dirname, '../../plugins/categorization/src/client.ts'),
      },
      {
        find: '@bunyaan/payload-categorization',
        replacement: path.resolve(__dirname, '../../plugins/categorization/src/index.ts'),
      },
    ],
  },
  server: {
    deps: {
      inline: ['@payloadcms/ui', '@payloadcms/richtext-lexical'],
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    include: ['tests/int/**/*.int.spec.ts'],
    hookTimeout: 30000,
    testTimeout: 30000,
    server: {
      deps: {
        inline: ['@payloadcms/ui', '@payloadcms/richtext-lexical'],
      },
    },
  },
})
