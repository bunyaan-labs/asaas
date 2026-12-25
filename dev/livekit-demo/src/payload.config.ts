import 'dotenv/config'
import { mongooseAdapter } from '@payloadcms/db-mongodb'
import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import nodemailer from 'nodemailer'
import type { TransportOptions } from 'nodemailer'
import sharp from 'sharp'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import { asaasPlugin } from '@bunyaan/asaas'
import { getServerSideURL, resolvePayloadUploadConfig } from '@bunyaan/asaas/utils'
import { defaultIsAdmin, defaultIsEditor } from '@bunyaan/asaas/auth'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

/**
 * =============================================================================
 * LIVEKIT DEMO — PAYLOAD CONFIGURATION
 * =============================================================================
 *
 * WHERE TO CONNECT YOUR LIVEKIT SERVER:
 *   1. Environment variables (dev/livekit-demo/.env):
 *        LIVEKIT_URL=wss://your-project.livekit.cloud   (or ws://localhost:7880 for --dev)
 *        LIVEKIT_API_KEY=...
 *        LIVEKIT_API_SECRET=...
 *        LIVEKIT_WEBHOOK_SECRET=...
 *   2. Payload Admin Panel (overrides `.env` at runtime, encrypted at rest):
 *        http://localhost:3050/admin/globals/livekit-settings
 *
 * USING `@bunyaan/payload-livekit` STANDALONE (NO ASAAS REQUIRED):
 *   The plugin is 100% independent from Asaas. In a plain Payload CMS project,
 *   import it directly in `plugins`:
 *
 *     import { livekitPlugin } from '@bunyaan/payload-livekit'
 *     plugins: [
 *       livekitPlugin({
 *         serverUrl: process.env.LIVEKIT_URL,
 *         apiKey: process.env.LIVEKIT_API_KEY,
 *         apiSecret: process.env.LIVEKIT_API_SECRET,
 *         webhookSecret: process.env.LIVEKIT_WEBHOOK_SECRET,
 *         enableRestApi: { basePath: '/livekit' },
 *         isAdmin: (u) => u?.role === 'admin',
 *         isEditor: (u) => Boolean(u), // allow signed-in users to create rooms
 *       }),
 *     ]
 *
 * In this demo app, we wire LiveKit through `asaasPlugin({ plugins: { livekit } })`,
 * which automatically mounts the same plugin plus Asaas ecosystem bridges
 * (Realtime incoming-call alerts, Gamification XP, and Reservations auto-rooms).
 */
export default (async () => {
  let databaseURL = process.env.DATABASE_URL || ''

  if (!databaseURL) {
    if (process.env.NODE_ENV !== 'production') {
      if (!(global as any)._mongoMemoryServerInstance) {
        console.log('No DATABASE_URL provided. Starting in-memory MongoDB...')
        const { MongoMemoryServer } = await import('mongodb-memory-server')
        ;(global as any)._mongoMemoryServerInstance = MongoMemoryServer.create()
      }
      const mongod = await (global as any)._mongoMemoryServerInstance
      databaseURL = mongod.getUri()
      process.env.DATABASE_URL = databaseURL
    } else {
      throw new Error('DATABASE_URL is required in production')
    }
  }

  return buildConfig({
    cookiePrefix: process.env.PAYLOAD_COOKIE_PREFIX || 'payload-livekit-demo',
    admin: {
      importMap: {
        baseDir: path.resolve(dirname),
      },
    },
    ...(process.env.SMTP_HOST?.trim()
      ? {
          email: nodemailerAdapter({
            defaultFromAddress: process.env.SMTP_FROM_EMAIL || '',
            defaultFromName: process.env.SMTP_FROM_NAME || '',
            skipVerify: process.env.SMTP_VERIFY !== 'true',
            transport: nodemailer.createTransport({
              service: 'SMTP',
              host: process.env.SMTP_HOST.trim(),
              port: Number.parseInt(process.env.SMTP_PORT || '587', 10),
              auth: {
                user: process.env.SMTP_USER as string,
                pass: process.env.SMTP_PASS as string,
              },
              tls: {
                rejectUnauthorized: process.env.SMTP_ALLOW_INSECURE === 'true' ? false : true,
              },
            } as TransportOptions) as any,
          }),
        }
      : {}),
    db: mongooseAdapter({
      url: databaseURL,
    }),
    upload: resolvePayloadUploadConfig(process.env),
    plugins: [
      asaasPlugin({
        modules: {
          payments: true,
          analytics: true,
          reservations: true,
        },
        plugins: {
          seo: (defaults) => ({
            ...defaults,
            generateTitle: ({ doc }: any) =>
              doc?.title ? `${doc.title} | LiveKit Demo` : 'LiveKit Demo',
            generateDescription: ({ doc }: any) =>
              doc?.description || doc?.summary || 'Powered by @bunyaan/payload-livekit',
          }),
          reservations: {
            defaultBufferTime: 15,
          },
          collectionActivity: {
            excludeCollections: ['deletion-logs'],
          },
          realtime: (defaults) => ({
            ...defaults,
            push: {
              ...(defaults?.push || {}),
              serviceWorkerPath: '/sw.js',
            },
          }),
          marketing: {
            cookieConsent: { enabled: true },
          },
          // ── LiveKit WebRTC Plugin Configuration ──────────────────────────────
          livekit: {
            // Fallback connection values (overridden by Admin → Settings → LiveKit Settings)
            serverUrl: process.env.LIVEKIT_URL,
            apiKey: process.env.LIVEKIT_API_KEY,
            apiSecret: process.env.LIVEKIT_API_SECRET,
            webhookSecret: process.env.LIVEKIT_WEBHOOK_SECRET,

            // Sidebar group name inside Payload Admin
            adminGroup: 'LiveKit',

            // Demo setting: let ANY signed-in user create & host their own conference room.
            // For production apps where only staff may create rooms, use `defaultIsEditor`.
            isAdmin: defaultIsAdmin,
            isEditor: (user) => Boolean(user),

            // Automatically creates a private call room when a reservation is confirmed
            autoCreateReservationRooms: true,

            // Mounts all REST endpoints under `/api/livekit/*`
            enableRestApi: {
              basePath: '/livekit',
            },

            // Opt-in HIPAA/GDPR immutable audit trail (`live-audit-logs`)
            collections: {
              liveAuditLogs: {},
            },

            // Optional S3 / Cloudflare R2 credentials for cloud recording egress
            egress: {
              bucket: process.env.LIVEKIT_EGRESS_S3_BUCKET,
              accessKey: process.env.LIVEKIT_EGRESS_S3_ACCESS_KEY,
              secretKey: process.env.LIVEKIT_EGRESS_S3_SECRET_KEY,
              region: process.env.LIVEKIT_EGRESS_S3_REGION,
              endpoint: process.env.LIVEKIT_EGRESS_S3_ENDPOINT,
            },
          },
        },
      }),
    ],
    cors: [getServerSideURL()].filter(Boolean),
    jobs: {
      access: {
        run: ({ req }: any): boolean => {
          if (defaultIsAdmin(req?.user) || defaultIsEditor(req?.user)) return true

          const secret = process.env.CRON_SECRET
          if (!secret) return false

          const authHeader = req?.headers?.get?.('authorization')
          return authHeader === `Bearer ${secret}`
        },
      },
      tasks: [],
    },
    secret: process.env.PAYLOAD_SECRET,
    sharp,
    typescript: {
      outputFile: path.resolve(dirname, 'payload-types.ts'),
    },
  })
})()
