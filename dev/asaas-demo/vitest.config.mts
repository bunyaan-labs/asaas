import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tsconfigPaths from 'vite-tsconfig-paths'
import path from 'path'

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  resolve: {
    alias: {
      '@payload-config': path.resolve(__dirname, './src/payload.config.ts'),
      'next/headers': path.resolve(__dirname, './node_modules/next/headers.js'),
      'next/navigation': path.resolve(__dirname, './node_modules/next/navigation.js'),
      '@bunyaan/payload-marketing/options': path.resolve(
        __dirname,
        '../../plugins/marketing/src/options.ts',
      ),
      '@bunyaan/payload-categorization/client': path.resolve(
        __dirname,
        '../../plugins/categorization/src/client.ts',
      ),
      '@bunyaan/payload-categorization': path.resolve(
        __dirname,
        '../../plugins/categorization/src/index.ts',
      ),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    include: ['tests/int/**/*.int.spec.ts'],
    hookTimeout: 30000,
    testTimeout: 30000,
  },
})
