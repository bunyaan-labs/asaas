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
import { customBlocks } from './blocks/config'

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
        extraBlocks: customBlocks,
        plugins: {
          // Reservations buffer time
          reservations: {
            defaultBufferTime: 15,
          },
          // Audit logs
          collectionActivity: {
            excludeCollections: ['deletion-logs'],
          },
          // Enable AI copilot
          ai: true,
          // Multisites Fleet Control Plane (disabled by default).
          // Set to `{ role: 'agent' }` for a Spoke website or `{ role: 'hub' }` for a Hub Control Plane.
          // See docs/6.4-multisites-network-control-plane.md
          multisites: false,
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
