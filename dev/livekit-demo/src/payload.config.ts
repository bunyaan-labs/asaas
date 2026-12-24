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
import { livekitPlugin } from '@bunyaan/payload-livekit'
import { getServerSideURL, resolvePayloadUploadConfig } from '@bunyaan/asaas/utils'
import { defaultIsAdmin, defaultIsEditor } from '@bunyaan/asaas/auth'
import { livekitDemoExtraBlocks } from './blocks/config'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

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
        extraBlocks: livekitDemoExtraBlocks,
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
        },
      }),
      livekitPlugin({
        serverUrl: process.env.LIVEKIT_URL,
        apiKey: process.env.LIVEKIT_API_KEY,
        apiSecret: process.env.LIVEKIT_API_SECRET,
        webhookSecret: process.env.LIVEKIT_WEBHOOK_SECRET,
        adminGroup: 'LiveKit',
        isAdmin: defaultIsAdmin,
        isEditor: defaultIsEditor,
        enableRestApi: {
          basePath: '/livekit',
        },
        collections: {
          liveAuditLogs: {},
        },
        egress: {
          bucket: process.env.LIVEKIT_EGRESS_S3_BUCKET,
          accessKey: process.env.LIVEKIT_EGRESS_S3_ACCESS_KEY,
          secretKey: process.env.LIVEKIT_EGRESS_S3_SECRET_KEY,
          region: process.env.LIVEKIT_EGRESS_S3_REGION,
          endpoint: process.env.LIVEKIT_EGRESS_S3_ENDPOINT,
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
