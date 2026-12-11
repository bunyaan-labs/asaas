import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  resolve: {
    alias: [
      { find: /^.*\.css$/, replacement: path.resolve(__dirname, './src/test/styleMock.js') },
      { find: '@asaas/core', replacement: path.resolve(__dirname, './src/core') },
      { find: '@asaas/ui', replacement: path.resolve(__dirname, './src/ui') },
      { find: '@asaas/admin', replacement: path.resolve(__dirname, './src/admin') },
      { find: '@', replacement: path.resolve(__dirname, './src') },
    ],
  },
  server: {
    deps: {
      inline: ['@payloadcms/ui'],
    },
  },
  test: {
    include: [
      'src/**/*.{test,spec}.?(c|m)[jt]s?(x)',
      '../../dev/asaas-demo/tests/int/blocks.int.spec.ts',
    ],
    server: {
      deps: {
        inline: ['@payloadcms/ui'],
      },
    },
  },
})
