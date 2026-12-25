import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import path from 'path'
import { fileURLToPath } from 'url'
import withPWAInit from '@ducanh2912/next-pwa'
import { resolveNextProxyMaxBodySizeBytes } from '@bunyaan/asaas/upload-limits'

const withPWA = withPWAInit({
  dest: 'public',
  cacheOnFrontEndNav: true,
  aggressiveFrontEndNavCaching: true,
  reloadOnOnline: true,
  disable: process.env.NODE_ENV === 'development',
  workboxOptions: {
    disableDevLogs: true,
  },
  fallbacks: {
    document: '/offline',
  },
})

const __filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(__filename)
import { redirects } from './redirects'

const nextConfig: NextConfig = {
  serverExternalPackages: ['sharp', 'file-type'],
  transpilePackages: [
    '@bunyaan/asaas',
    '@bunyaan/payload-ai',
    '@bunyaan/payload-social',
    '@bunyaan/payload-gamifications',
    '@bunyaan/payload-categorization',
    '@bunyaan/payload-frontend-editor',
    '@bunyaan/payload-livekit',
    '@bunyaan/payload-marketing',
    '@bunyaan/payload-multisites',
    '@bunyaan/payload-realtime',
  ],
  images: {
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 86400,
    localPatterns: [
      {
        // Allow all local image paths (covers all Payload upload collections under /api/** and public assets under /default/**)
        pathname: '/**',
      },
    ],
    qualities: [75, 100],
    remotePatterns: [
      ...[
        process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3030',
        process.env.NEXT_PUBLIC_S3_URL,
        process.env.S3_PUBLIC_URL,
        process.env.S3_ENDPOINT,
        'https://cloud.bunyaan.co.uk',
      ]
        .filter((item): item is string => Boolean(item))
        .map((item) => {
          try {
            const url = new URL(item)
            return {
              hostname: url.hostname,
              protocol: url.protocol.replace(':', '') as 'http' | 'https',
            }
          } catch {
            return null
          }
        })
        .filter((item): item is { hostname: string; protocol: 'http' | 'https' } => item !== null),
    ],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains; preload',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
        ],
      },
    ]
  },
  webpack: (webpackConfig: any) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }
    webpackConfig.resolve.alias = {
      ...webpackConfig.resolve.alias,
      '@payloadcms/next': path.resolve(dirname, 'node_modules/@payloadcms/next'),
      '@payloadcms/ui': path.resolve(dirname, 'node_modules/@payloadcms/ui'),
      react: path.resolve(dirname, 'node_modules/react'),
      'react-dom': path.resolve(dirname, 'node_modules/react-dom'),
      payload: path.resolve(dirname, 'node_modules/payload'),
    }
    return webpackConfig
  },
  redirects,
  turbopack: {
    root: path.resolve(dirname, '../../'),
    resolveAlias: {
      '@payloadcms/next': './node_modules/@payloadcms/next',
      '@payloadcms/ui': './node_modules/@payloadcms/ui',
      react: './node_modules/react',
      'react-dom': './node_modules/react-dom',
      payload: './node_modules/payload',
    },
  },
  sassOptions: {
    loadPaths: [
      path.resolve(dirname, 'node_modules/@payloadcms/ui/dist/scss'),
      path.resolve(dirname, '../../node_modules/@payloadcms/ui/dist/scss'),
    ],
  },
  experimental: {
    proxyClientMaxBodySize: resolveNextProxyMaxBodySizeBytes(process.env),
  },
}

export default withPWA(withPayload(nextConfig) as Parameters<typeof withPWA>[0])
