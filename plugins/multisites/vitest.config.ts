import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  resolve: {
    alias: [{ find: /^.*\.css$/, replacement: path.resolve(__dirname, './src/test/styleMock.js') }],
  },
  server: {
    deps: {
      inline: ['@payloadcms/ui'],
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    globals: false,
    server: {
      deps: {
        inline: ['@payloadcms/ui'],
      },
    },
  },
})
