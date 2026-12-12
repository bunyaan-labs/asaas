import { defineConfig, type Options } from 'tsup'
import {
  readFileSync,
  writeFileSync,
  readdirSync,
  statSync,
  mkdirSync,
  copyFileSync,
  existsSync,
} from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import type { Plugin } from 'esbuild'

// ─────────────────────────────────────────────────────────────────────────────
// Path Resolution Utilities
// ─────────────────────────────────────────────────────────────────────────────
const EXTENSIONS = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.mts', '']
const INDEX_FILES = ['index.ts', 'index.tsx', 'index.js', 'index.jsx', 'index.mjs', 'index.mts']

function resolveWithExtensions(basePath: string): string | null {
  // First, try the path as-is (might already have extension)
  if (existsSync(basePath) && statSync(basePath).isFile()) {
    return basePath
  }

  // Try adding extensions
  for (const ext of EXTENSIONS) {
    const pathWithExt = basePath + ext
    if (existsSync(pathWithExt) && statSync(pathWithExt).isFile()) {
      return pathWithExt
    }
  }

  // Try as a directory with index file
  if (existsSync(basePath) && statSync(basePath).isDirectory()) {
    for (const indexFile of INDEX_FILES) {
      const indexPath = join(basePath, indexFile)
      if (existsSync(indexPath) && statSync(indexPath).isFile()) {
        return indexPath
      }
    }
  }

  return null
}

// ─────────────────────────────────────────────────────────────────────────────
// Path Alias Resolution Plugin
// ─────────────────────────────────────────────────────────────────────────────
const pathAliasPlugin: Plugin = {
  name: 'path-alias-resolver',
  setup(build) {
    // Resolve @/ to src/
    build.onResolve({ filter: /^@\// }, (args) => {
      const relativePath = args.path.replace(/^@\//, '')
      const basePath = resolve(__dirname, 'src', relativePath)
      const resolvedPath = resolveWithExtensions(basePath)
      if (resolvedPath) {
        return { path: resolvedPath }
      }
      // Let esbuild handle the error if not found
      return { path: basePath }
    })

    // Resolve @asaas/core/* to src/core/*
    build.onResolve({ filter: /^@asaas\/core(\/.*)?$/ }, (args) => {
      const subpath = args.path.replace(/^@asaas\/core\/?/, '')
      const basePath = subpath
        ? resolve(__dirname, 'src/core', subpath)
        : resolve(__dirname, 'src/core')
      const resolvedPath = resolveWithExtensions(basePath)
      if (resolvedPath) {
        return { path: resolvedPath }
      }
      return { path: basePath }
    })

    // Resolve @asaas/ui/* to src/ui/*
    build.onResolve({ filter: /^@asaas\/ui(\/.*)?$/ }, (args) => {
      const subpath = args.path.replace(/^@asaas\/ui\/?/, '')
      const basePath = subpath
        ? resolve(__dirname, 'src/ui', subpath)
        : resolve(__dirname, 'src/ui')
      const resolvedPath = resolveWithExtensions(basePath)
      if (resolvedPath) {
        return { path: resolvedPath }
      }
      return { path: basePath }
    })

    // Resolve @asaas/admin/* to src/admin/*
    build.onResolve({ filter: /^@asaas\/admin(\/.*)?$/ }, (args) => {
      const subpath = args.path.replace(/^@asaas\/admin\/?/, '')
      const basePath = subpath
        ? resolve(__dirname, 'src/admin', subpath)
        : resolve(__dirname, 'src/admin')
      const resolvedPath = resolveWithExtensions(basePath)
      if (resolvedPath) {
        return { path: resolvedPath }
      }
      return { path: basePath }
    })
  },
}

// ─────────────────────────────────────────────────────────────────────────────
// CSS/SCSS Loader Plugin - treats style imports as external
// ─────────────────────────────────────────────────────────────────────────────
const cssExternalPlugin: Plugin = {
  name: 'css-external',
  setup(build) {
    // Mark CSS/SCSS imports as external - they'll be copied separately
    build.onResolve({ filter: /\.(css|scss|sass)$/ }, (args) => {
      return { path: args.path, external: true }
    })
  },
}

// ─────────────────────────────────────────────────────────────────────────────
// Entry Points
// ─────────────────────────────────────────────────────────────────────────────

// Server-side entry points (no 'use client')
// NOTE: Entry points use stub files at src/ root to align JS and .d.ts output paths.
// tsup flattens entry keys (core → dist/core.js), tsc preserves structure (src/core.ts → dist/core.d.ts).
// By using src/core.ts (which re-exports from ./export/core), both outputs land at dist/core.*.
const serverEntries: Record<string, string> = {
  // Main exports
  index: 'src/index.ts',
  core: 'src/core.ts',
  admin: 'src/admin.ts',
  adminVisibility: 'src/adminVisibility.ts',

  // AI module
  ai: 'src/ai.ts',

  // Multisites
  multisites: 'src/multisites.ts',

  // Feature modules
  licensing: 'src/licensing.ts',
  payments: 'src/payments.ts',
  analytics: 'src/analytics.ts',
  reservations: 'src/reservations.ts',
  ecommerce: 'src/ecommerce.ts',
  tax: 'src/tax.ts',
  accounts: 'src/accounts.ts',
  content: 'src/content.ts',
  'form-builder': 'src/form-builder/index.ts',
  essentials: 'src/essentials/index.ts',
  theme: 'src/theme.ts',
  search: 'src/search/index.ts',

  // Collections & Globals & Blocks
  collections: 'src/collections.ts',
  globals: 'src/globals.ts',
  blocks: 'src/blocks.ts',
  'blocks/registry': 'src/blocks/registry.ts',

  // Server utilities
  server: 'src/server.ts',
  middleware: 'src/core/middleware/index.ts',
  errors: 'src/core/errors/index.ts',
  validation: 'src/core/validation/optionsSchema.ts',
  security: 'src/security.ts',
  sitemap: 'src/sitemap.ts',

  // Config & Plugin integration
  'payload-config': 'src/payloadConfig.ts',
  payloadConfig: 'src/payloadConfig.ts',
  plugins: 'src/export/plugins/index.ts',
  seed: 'src/seed.ts',
  utils: 'src/utils.ts',
  proxy: 'src/proxy.ts',
  auth: 'src/auth.ts',

  // Fields
  fields: 'src/export/fields/index.ts',

  // External plugin re-exports
  categorization: 'src/categorization.ts',
  social: 'src/social.ts',
  gamification: 'src/gamification.ts',
  gamifications: 'src/gamifications.ts',
  'frontend-editor': 'src/frontendEditor.ts',
  frontendEditor: 'src/frontendEditor.ts',
  marketing: 'src/marketing.ts',
  notifications: 'src/notifications.ts',

  // Pagination
  pagination: 'src/export/pagination/index.ts',

  // Admin components (server)
  'admin/ResetPasswordButton': 'src/accounts/admin/reset-password-button/ResetPasswordButton.tsx',
  'admin/MediaHubView': 'src/core/media/MediaHubView.tsx',
  'admin/TwoFactorUserField': 'src/auth/admin/TwoFactorUserField.tsx',
  'admin/widgets': 'src/admin/widgets/widgetRegistry.ts',

  // Media preview index (server)
  'admin/media-preview': 'src/admin/components/media-preview/index.ts',

  // Plain JS utility (non-TS)
  'upload-limits': 'src/core/utils/uploadLimits.mjs',
}

// Client-side entry points (need 'use client' directive)
// NOTE: Entry points use stub files at src/ root to align JS and .d.ts output paths.
const clientEntries: Record<string, string> = {
  // Client exports
  'ai/client': 'src/ai/client.ts',
  'ai/admin': 'src/ai/admin.ts',
  'multisites/client': 'src/multisites/client.ts',
  'multisites/admin': 'src/multisites/admin.ts',

  // Views & Providers
  views: 'src/views.ts',
  providers: 'src/providers.ts',
  client: 'src/client.ts',

  // UI components
  ui: 'src/ui.ts',
  components: 'src/components.ts',

  // Admin client components
  'admin/GenerateSitemapButton.client': 'src/essentials/admin/GenerateSitemapButton.client.tsx',

  // Tax admin components (client components with 'use client')
  'tax/admin/TaxRateRowLabel': 'src/tax/admin/TaxRateRowLabel.tsx',
  'tax/admin/TaxClassRowLabel': 'src/tax/admin/TaxClassRowLabel.tsx',
  'tax/admin/TaxItemRowLabel': 'src/tax/admin/TaxItemRowLabel.tsx',

  // Media preview components (client components)
  'admin/MediaPreviewCell': 'src/admin/components/media-preview/MediaPreviewCell.tsx',
  'admin/MediaFileCell': 'src/admin/components/media-preview/MediaFileCell.tsx',
  'admin/MediaPreviewField': 'src/admin/components/media-preview/MediaPreviewField.tsx',
  'admin/MediaPreviewModal': 'src/admin/components/media-preview/MediaPreviewModal.tsx',
  'admin/OfficeDocumentViewer': 'src/admin/components/media-preview/OfficeDocumentViewer.tsx',
  'admin/TextCodeViewer': 'src/admin/components/media-preview/TextCodeViewer.tsx',

  // Other admin client components
  'admin/RelationalMediaPreview': 'src/admin/components/RelationalMediaPreview.tsx',
  'admin/RegisterRoleSecurityField':
    'src/accounts/admin/register-role-field/RegisterRoleSecurityField.tsx',
  'admin/FaviconUploader': 'src/essentials/admin/FaviconUploader.tsx',
  'admin/StoreCurrencySelectField': 'src/core/admin/StoreCurrencySelectField.tsx',
  'admin/PhoneFieldComponent': 'src/core/admin/PhoneFieldComponent.tsx',
  'admin/IconNameField': 'src/core/admin/IconNameField.tsx',
  'admin/PasteTextField': 'src/core/admin/PasteTextField.tsx',
  'admin/ProductPriceCell': 'src/ecommerce/admin/ProductPriceCell.tsx',
  'admin/ProductVariantsField': 'src/ecommerce/admin/variants/ProductVariantsField.tsx',
  'admin/VariantTypeOptionsField': 'src/ecommerce/admin/variants/VariantTypeOptionsField.tsx',
  'admin/CurrencyPricingNotice': 'src/ecommerce/admin/CurrencyPricingNotice.tsx',
  'admin/SellThisProductToggleField': 'src/ecommerce/admin/SellThisProductToggleField.tsx',
  'admin/ServicePricingCell': 'src/reservations/admin/ServicePricingCell.tsx',
  'admin/DepositAmountField': 'src/reservations/admin/DepositAmountField.tsx',
  'admin/TwoFactorSettingsField': 'src/auth/admin/TwoFactorSettingsField.tsx',
}

// ─────────────────────────────────────────────────────────────────────────────
// External Dependencies
// ─────────────────────────────────────────────────────────────────────────────
const baseExternal = [
  // Peer dependencies — never bundle these
  'react',
  'react-dom',
  'react/jsx-runtime',
  'next',
  'next/headers',
  'next/link',
  'next/navigation',
  'next/image',
  'next/dynamic',
  'next/font',
  'next/server',
  'next-themes',
  'payload',
  '@payloadcms/ui',
  '@payloadcms/ui/*',
  '@payloadcms/next',
  '@payloadcms/next/*',
  '@payloadcms/richtext-lexical',
  '@payloadcms/richtext-lexical/*',
  '@payloadcms/plugin-seo',
  '@payloadcms/plugin-redirects',
  '@payloadcms/plugin-nested-docs',
  '@payloadcms/plugin-search',
  '@payloadcms/plugin-form-builder',
  '@payloadcms/plugin-sentry',
  '@payloadcms/plugin-mcp',
  '@payloadcms/plugin-import-export',
  '@payloadcms/storage-s3',
  '@payloadcms/admin-bar',
  '@payloadcms/live-preview-react',
  '@payloadcms/translations',
  '@payloadcms/plugin-stripe',
  '@payloadcms/plugin-ecommerce',

  // Server-only marker
  'only-server',

  // Workspace dependencies — keep external for pnpm to resolve
  '@bunyaan/payload-ai',
  '@bunyaan/payload-ai/*',
  '@bunyaan/payload-categorization',
  '@bunyaan/payload-categorization/*',
  '@bunyaan/payload-frontend-editor',
  '@bunyaan/payload-frontend-editor/*',
  '@bunyaan/payload-gamifications',
  '@bunyaan/payload-gamifications/*',
  '@bunyaan/payload-marketing',
  '@bunyaan/payload-marketing/*',
  '@bunyaan/payload-multisites',
  '@bunyaan/payload-multisites/*',
  '@bunyaan/payload-realtime',
  '@bunyaan/payload-realtime/*',
  '@bunyaan/payload-social',
  '@bunyaan/payload-social/*',

  // Server-only dependencies — must NOT be bundled into client code
  'ioredis',
  'twilio',
  'nodemailer',
  'pino',
  'pino-pretty',
  'worker_threads',
  'ejs',
  'juice',
  '@google-cloud/recaptcha-enterprise',
  'ip-location-api',

  // Heavy runtime dependencies — keep external
  'stripe',
  '@stripe/stripe-js',
  '@stripe/react-stripe-js',
  '@mollie/api-client',
  '@paypal/react-paypal-js',
  'better-auth',
  '@delmaredigital/payload-better-auth',
  'payload-plugin-related-items',
  'payload-reserve',
  '@sentry/nextjs',
  'analytics',

  // UI libraries — keep external for tree-shaking
  'lucide-react',
  'react-icons',
  'react-icons/*',
  'recharts',
  'embla-carousel-react',
  'react-day-picker',
  'react-phone-number-input',
  'react-phone-number-input/*',
  'react-player',
  'react-resizable-panels',
  'react-simple-maps',
  'react-hook-form',
  '@hookform/resolvers',
  'vaul',
  'sonner',
  'cmdk',
  'input-otp',
  'radix-ui',
  '@radix-ui/*',
  'class-variance-authority',
  'clsx',
  'tailwind-merge',
  'date-fns',
  'date-fns/*',
  'zod',
  'dompurify',
  'qrcode.react',
  'prism-react-renderer',
  'geist',
  'geist/*',
  'd3-geo',
  'd3-scale',
  'topojson-client',
  'jspreadsheet-ce',
  'jsuites',
  'libphonenumber-js',
  'libphonenumber-js/*',

  // Node.js built-ins
  'fs',
  'path',
  'url',
  'crypto',
  'net',
  'tls',
  'http',
  'https',
  'stream',
  'events',
  'util',
  'os',
  'buffer',
  'node:fs',
  'node:path',
  'node:url',
  'node:crypto',
  'node:net',
  'node:tls',
  'node:http',
  'node:https',
  'node:stream',
  'node:events',
  'node:util',
  'node:os',
  'node:buffer',
  'node:process',

  // Host app config alias — must stay external so it resolves in host
  '@payload-config',
]

// ─────────────────────────────────────────────────────────────────────────────
// CSS Copy Utility
// ─────────────────────────────────────────────────────────────────────────────
function copyStyleFiles() {
  const stylePaths = [
    { src: 'src/theme/asaas-globals.css', dest: 'dist/globals.css' },
    { src: 'src/theme/admin.scss', dest: 'dist/admin.scss' },
    { src: 'src/theme/multisites.scss', dest: 'dist/multisites.scss' },
  ]

  // Copy theme directory for ./styles/* export
  const copyDir = (srcDir: string, destDir: string) => {
    try {
      const files = readdirSync(srcDir)
      mkdirSync(destDir, { recursive: true })
      for (const file of files) {
        const srcPath = join(srcDir, file)
        const destPath = join(destDir, file)
        const stat = statSync(srcPath)
        if (stat.isDirectory()) {
          copyDir(srcPath, destPath)
        } else if (file.endsWith('.css') || file.endsWith('.scss')) {
          copyFileSync(srcPath, destPath)
        }
      }
    } catch {
      // Directory doesn't exist, skip
    }
  }

  // Copy individual files
  for (const { src, dest } of stylePaths) {
    try {
      mkdirSync(dirname(dest), { recursive: true })
      copyFileSync(src, dest)
    } catch {
      // File doesn't exist, skip
    }
  }

  // Copy entire theme directory to dist/styles
  copyDir('src/theme', 'dist/styles')
}

// ─────────────────────────────────────────────────────────────────────────────
// Use Client Directive Utility
// ─────────────────────────────────────────────────────────────────────────────
function addUseClientDirective(dir: string) {
  try {
    const stat = statSync(dir)
    if (stat.isFile() && dir.endsWith('.js')) {
      const content = readFileSync(dir, 'utf8')
      if (!content.startsWith('"use client"') && !content.startsWith("'use client'")) {
        writeFileSync(dir, '"use client";\n' + content)
      }
      return
    }
    if (!stat.isDirectory()) return
  } catch {
    return
  }

  for (const file of readdirSync(dir)) {
    const fullPath = join(dir, file)
    const fileStat = statSync(fullPath)
    if (fileStat.isDirectory()) {
      addUseClientDirective(fullPath)
    } else if (file.endsWith('.js') && !file.includes('chunk-')) {
      const content = readFileSync(fullPath, 'utf8')
      if (!content.startsWith('"use client"') && !content.startsWith("'use client'")) {
        writeFileSync(fullPath, '"use client";\n' + content)
      }
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Directive Re-injection Utility (server build)
// ─────────────────────────────────────────────────────────────────────────────
// esbuild 0.19+ propagates 'use client'/'use server' to entry points and
// single-module chunks naturally, but some code-split chunks that originate
// from directive-carrying source files may still need the directive injected.
// This scanner walks dist/ and re-injects the directive when the chunk name
// maps back to a source file that declares one.
function reinjectServerDirectives(distDir: string, srcDir: string) {
  try {
    const files = readdirSync(distDir)
    for (const file of files) {
      const fullPath = join(distDir, file)
      const stat = statSync(fullPath)
      if (stat.isDirectory()) {
        reinjectServerDirectives(fullPath, srcDir)
        continue
      }
      if (!file.endsWith('.js') || file.endsWith('.map')) continue

      // Check if the file already has a directive
      const content = readFileSync(fullPath, 'utf8')
      if (
        content.startsWith('"use client"') ||
        content.startsWith("'use client'") ||
        content.startsWith('"use server"') ||
        content.startsWith("'use server'")
      ) {
        continue
      }

      // Derive the base name from the hash-suffixed chunk name, e.g.
      // "BulkEditorModal-MVSU6AGO.js" → "BulkEditorModal"
      // "getTestimonials.action-V6M7HDVT.js" → "getTestimonials.action"
      const baseName = file.replace(/\.js$/, '').replace(/-[A-Z0-9]{8}$/, '')
      if (!baseName) continue

      // Search for a matching source file with the same base name
      const directive = findDirectiveForBaseName(srcDir, baseName)
      if (directive) {
        writeFileSync(fullPath, directive + ';\n' + content)
      }
    }
  } catch {
    // Skip unreadable directories
  }
}

function findDirectiveForBaseName(srcDir: string, baseName: string): string | null {
  try {
    const entries = readdirSync(srcDir)
    for (const entry of entries) {
      const fullPath = join(srcDir, entry)
      const stat = statSync(fullPath)
      if (stat.isDirectory()) {
        const result = findDirectiveForBaseName(fullPath, baseName)
        if (result) return result
      } else if (
        (entry === baseName + '.ts' ||
          entry === baseName + '.tsx' ||
          entry === baseName + '.js' ||
          entry === baseName + '.jsx') &&
        stat.isFile()
      ) {
        try {
          const src = readFileSync(fullPath, 'utf8').trimStart()
          if (src.startsWith("'use client'") || src.startsWith('"use client"')) {
            return '"use client"'
          }
          if (src.startsWith("'use server'") || src.startsWith('"use server"')) {
            return '"use server"'
          }
        } catch {
          // skip
        }
      }
    }
  } catch {
    // skip
  }
  return null
}

// ─────────────────────────────────────────────────────────────────────────────
// Tsup Configuration
// ─────────────────────────────────────────────────────────────────────────────
const baseOptions: Partial<Options> = {
  format: ['esm'],
  // treeshake intentionally omitted: esbuild 0.19+ handles tree-shaking and
  // preserves 'use client'/'use server' directives natively. Enabling the
  // Rollup treeshake pass (treeshake: true) triggers MODULE_LEVEL_DIRECTIVE,
  // UNUSED_EXTERNAL_IMPORT, and EMPTY_BUNDLE warnings that appear on stderr
  // and block the changesets publish pipeline.
  sourcemap: true,
  minify: false,
  external: baseExternal,
  esbuildPlugins: [pathAliasPlugin, cssExternalPlugin],
  esbuildOptions(options) {
    options.jsx = 'automatic'
  },
}

export default defineConfig([
  // ─── Server-side entries ──────────────────────────────────────────────────
  {
    ...baseOptions,
    entry: serverEntries,
    // DTS generation disabled due to package size - use tsc-alias approach instead
    dts: false,
    splitting: true,
    clean: true,
    async onSuccess() {
      // Copy CSS/SCSS files after server build (since it has clean: true)
      copyStyleFiles()
      // Re-inject 'use client'/'use server' into any code-split chunks whose
      // source file carried a directive but esbuild didn't propagate it.
      reinjectServerDirectives(join(process.cwd(), 'dist'), join(process.cwd(), 'src'))
    },
  },

  // ─── Client-side entries ──────────────────────────────────────────────────
  {
    ...baseOptions,
    entry: clientEntries,
    dts: false,
    splitting: false, // Preserve 'use client' directive at module boundary
    clean: false,
    async onSuccess() {
      // Add 'use client' directive to client entry files
      const clientTargets = [
        'dist/ai/client.js',
        'dist/ai/admin.js',
        'dist/multisites/client.js',
        'dist/multisites/admin.js',
        'dist/views.js',
        'dist/providers.js',
        'dist/client.js',
        'dist/ui.js',
        'dist/components.js',
        'dist/admin/GenerateSitemapButton.client.js',
        // Tax admin
        'dist/tax/admin/TaxRateRowLabel.js',
        'dist/tax/admin/TaxClassRowLabel.js',
        'dist/tax/admin/TaxItemRowLabel.js',
        // Media preview
        'dist/admin/MediaPreviewCell.js',
        'dist/admin/MediaFileCell.js',
        'dist/admin/MediaPreviewField.js',
        'dist/admin/MediaPreviewModal.js',
        'dist/admin/OfficeDocumentViewer.js',
        'dist/admin/TextCodeViewer.js',
        // Other admin client components
        'dist/admin/RelationalMediaPreview.js',
        'dist/admin/RegisterRoleSecurityField.js',
        'dist/admin/FaviconUploader.js',
        'dist/admin/StoreCurrencySelectField.js',
        'dist/admin/PhoneFieldComponent.js',
        'dist/admin/IconNameField.js',
        'dist/admin/PasteTextField.js',
        'dist/admin/ProductPriceCell.js',
        'dist/admin/ProductVariantsField.js',
        'dist/admin/VariantTypeOptionsField.js',
        'dist/admin/CurrencyPricingNotice.js',
        'dist/admin/SellThisProductToggleField.js',
        'dist/admin/ServicePricingCell.js',
        'dist/admin/DepositAmountField.js',
        'dist/admin/TwoFactorSettingsField.js',
      ]

      for (const target of clientTargets) {
        addUseClientDirective(join(process.cwd(), target))
      }
    },
  },
])
