import { defineConfig } from 'tsup'
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'

// Client-side entry points (need 'use client' directive)
const clientEntries = {
  client: 'src/export/client.ts',
  admin: 'src/export/admin.ts',
  // Individual admin components
  'admin/views/AIReviewQueueView': 'src/admin/views/AIReviewQueueView.tsx',
  'admin/views/AIDataAccessView': 'src/admin/views/AIDataAccessView.tsx',
  'admin/components/CopilotProvider': 'src/admin/components/CopilotProvider.tsx',
  'admin/components/CopilotLauncher': 'src/admin/components/CopilotLauncher.tsx',
  'admin/components/CopilotPanel': 'src/admin/components/CopilotPanel.tsx',
  'admin/components/ProposalCard': 'src/admin/components/ProposalCard.tsx',
  'admin/components/DiffTable': 'src/admin/components/DiffTable.tsx',
  'admin/components/RiskBadge': 'src/admin/components/RiskBadge.tsx',
  'admin/components/ApprovalBar': 'src/admin/components/ApprovalBar.tsx',
  'admin/components/ProviderTestButton': 'src/admin/components/ProviderTestButton.tsx',
  'admin/components/ProposalTimeline': 'src/admin/components/ProposalTimeline.tsx',
  'admin/components/InlineProposalActions': 'src/admin/components/InlineProposalActions.tsx',
  'admin/components/ProposalReviewBanner': 'src/admin/components/ProposalReviewBanner.tsx',
  'admin/components/page/PageContextCollector': 'src/admin/components/page/PageContextCollector.tsx',
  'admin/components/page/ExplainModeOverlay': 'src/admin/components/page/ExplainModeOverlay.tsx',
  'admin/components/page/FieldHighlighter': 'src/admin/components/page/FieldHighlighter.tsx',
  'admin/components/page/PageContextChip': 'src/admin/components/page/PageContextChip.tsx',
  'admin/hooks/useCopilotPageContext': 'src/admin/hooks/useCopilotPageContext.ts',
  // Insights components
  'admin/components/insights/ChartCard': 'src/admin/components/insights/ChartCard.tsx',
  'admin/components/insights/ChartDataTable': 'src/admin/components/insights/ChartDataTable.tsx',
  'admin/components/insights/ChartModal': 'src/admin/components/insights/ChartModal.tsx',
}

// Server-side entry points (no 'use client')
const serverEntries = {
  index: 'src/export/index.ts',
  server: 'src/export/server.ts',
  testing: 'src/export/testing.ts',
  pageContext: 'src/pageContext/index.ts',
  insights: 'src/insights/index.ts',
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
  '@payloadcms/richtext-lexical',
  'only-server',
  // AI SDK dependencies (kept external as they're listed as dependencies)
  'ai',
  '@ai-sdk/react',
  '@ai-sdk/openai',
  '@ai-sdk/anthropic',
  '@ai-sdk/google',
  '@ai-sdk/groq',
  '@ai-sdk/deepseek',
  '@ai-sdk/openai-compatible',
  // Other dependencies
  'date-fns',
  '@date-fns/tz',
  'minisearch',
  'recharts',
  'zod',
  // Optional dependencies
  'ioredis',
  // Node.js built-ins
  'fs',
  'path',
  'url',
  'crypto',
  'node:fs',
  'node:path',
  'node:url',
  'node:crypto',
  // Host app config alias
  '@payload-config',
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
      const clientTargets = [
        'dist/client.js',
        'dist/admin.js',
        'dist/admin',
      ]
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
