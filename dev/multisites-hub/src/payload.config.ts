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
    cookiePrefix: process.env.PAYLOAD_COOKIE_PREFIX || 'payload-hub',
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
          // Enable Realtime plugin (powers Bunyaan.io Cloud live updates & alerts for Multisites)
          realtime: true,
          // Multisites Fleet Control Plane (Hub role on port 3040)
          multisites: {
            role: 'hub',
            hub: {
              pollIntervalMinutes: 5,
              allowPrivateNetworks: process.env.NODE_ENV !== 'production',
              realtime: {
                coalesceWindowMs: 1000,
                enablePresence: true,
              },
            },
          },
        },
      }),
    ],
    onInit: async (payload) => {
      if (
        process.env.NODE_ENV === 'production' ||
        process.env.MULTISITES_SEED_DEMO_SPOKE === 'false'
      ) {
        return
      }

      const demoSpokeId = process.env.MULTISITES_DEMO_SPOKE_ID || 'asaas-demo'
      const demoSpokeUrl = (
        process.env.MULTISITES_DEMO_SPOKE_URL || 'http://localhost:3030'
      ).replace(/\/+$/, '')
      const demoSpokeSecret =
        process.env.MULTISITES_DEMO_SPOKE_SECRET ||
        'ms_sec_local_dev_asaas_demo_spoke_secret_32c'

      try {
        const existing = await payload.find({
          collection: 'multisites-sites' as any,
          where: { siteId: { equals: demoSpokeId } },
          limit: 1,
          overrideAccess: true,
        })

        if (!existing?.docs?.length) {
          await (payload.create as any)({
            collection: 'multisites-sites',
            data: {
              name: 'Asaas Demo (Local Spoke)',
              siteId: demoSpokeId,
              url: demoSpokeUrl,
              environment: 'development',
              clientGroup: 'Local Demo Fleet',
              status: 'pending',
              signingSecretEncrypted: demoSpokeSecret,
              ssoEnabled: true,
              pollEnabled: true,
              pollIntervalMinutes: 5,
              notes:
                'Auto-registered local spoke pointing to dev/asaas-demo (http://localhost:3030).',
            },
            overrideAccess: true,
          })
        } else {
          const existingDoc = existing.docs[0] as any
          await (payload.update as any)({
            collection: 'multisites-sites',
            id: existingDoc.id,
            data: {
              url: existingDoc.url || demoSpokeUrl,
              signingSecretEncrypted: demoSpokeSecret,
            },
            overrideAccess: true,
          })
        }
      } catch {
        // Non-blocking: ignore if collections are still migrating or bootstrapping
      }
    },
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
