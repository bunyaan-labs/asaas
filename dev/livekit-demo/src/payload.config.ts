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
import { defineSocialCollection, createSearchBeforeSync } from '@bunyaan/asaas/plugins'
import { getServerSideURL, resolvePayloadUploadConfig } from '@bunyaan/asaas/utils'
import { Projects } from './collections/Projects'
import { ProjectsMedia } from './collections/ProjectsMedia'
import { Courses } from './collections/Courses'
import { CourseEnrollments } from './collections/CourseEnrollments'
import { demoExtraBlocks } from './blocks/config'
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
        extraBlocks: demoExtraBlocks,
        collections: [Projects, ProjectsMedia, Courses, CourseEnrollments],
        uploadCollections: [ProjectsMedia],
        // Polymorphic PayableItem Developer Showcase:
        // Demonstrates registering a custom `courses` collection in user-land without
        // touching `@bunyaan/asaas` payment internals.
        payable: {
          collections: {
            courses: {
              itemType: 'course',
              titleField: 'title',
              requiresShipping: false,
              validateAvailability: (doc, quantity) => {
                const title = doc?.title || doc?.id || 'Course'
                if (doc?.status && doc.status !== 'published') {
                  return {
                    ok: false,
                    reason: `Course "${title}" is not open for enrollment.`,
                  }
                }
                if (
                  typeof doc?.maxSeats === 'number' &&
                  doc.maxSeats > 0 &&
                  (Number(doc?.enrolledCount) || 0) + quantity > doc.maxSeats
                ) {
                  return {
                    ok: false,
                    reason: `Course "${title}" has reached its maximum seat capacity.`,
                  }
                }
                return { ok: true }
              },
              onPaymentSuccess: async ({ payload, doc, item, orderId, transactionId, user }) => {
                const existing = await payload.find({
                  collection: 'course-enrollments' as any,
                  where: {
                    and: [
                      { course: { equals: doc.id } },
                      { transaction: { equals: transactionId } },
                    ],
                  },
                  limit: 1,
                  depth: 0,
                  overrideAccess: true,
                })

                if (existing.totalDocs > 0) return

                await payload.create({
                  collection: 'course-enrollments' as any,
                  data: {
                    course: doc.id,
                    student: user?.id || undefined,
                    studentEmail: user?.email || undefined,
                    status: 'active',
                    order: orderId || undefined,
                    transaction: transactionId,
                    amountPaid: item.unitAmount * item.quantity,
                    currency: item.currency,
                    enrolledAt: new Date().toISOString(),
                  } as any,
                  overrideAccess: true,
                })

                await payload.update({
                  collection: 'courses' as any,
                  id: doc.id,
                  data: {
                    enrolledCount: (Number(doc.enrolledCount) || 0) + item.quantity,
                  } as any,
                  overrideAccess: true,
                })
              },
              onPaymentRefunded: async ({
                payload,
                doc,
                item,
                orderId,
                refundId,
                transactionId,
                isFullRefund,
              }) => {
                if (!isFullRefund) return

                const matchConditions: any[] = [
                  { course: { equals: doc.id } },
                  { status: { equals: 'active' } },
                ]
                if (transactionId) {
                  matchConditions.push({ transaction: { equals: transactionId } })
                } else if (orderId) {
                  matchConditions.push({ order: { equals: orderId } })
                }

                const enrollments = await payload.find({
                  collection: 'course-enrollments' as any,
                  where: { and: matchConditions },
                  limit: 50,
                  depth: 0,
                  overrideAccess: true,
                })

                if (enrollments.docs.length === 0) return

                const nowIso = new Date().toISOString()
                for (const enrollment of enrollments.docs) {
                  await payload.update({
                    collection: 'course-enrollments' as any,
                    id: enrollment.id,
                    data: {
                      status: 'revoked',
                      revokedAt: nowIso,
                      refundId,
                    } as any,
                    overrideAccess: true,
                  })
                }

                await payload.update({
                  collection: 'courses' as any,
                  id: doc.id,
                  data: {
                    enrolledCount: Math.max(0, (Number(doc.enrolledCount) || 0) - item.quantity),
                  } as any,
                  overrideAccess: true,
                })
              },
            },
          },
        },
        admin: {
          icons: {
            projects:
              '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/><path d="M8 10v4"/><path d="M12 10v2"/><path d="M16 10v6"/></svg>',
            'projects-media':
              '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>',
            courses:
              '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/></svg>',
            'course-enrollments':
              '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="16 11 18 13 22 9"/></svg>',
          },
        },
        plugins: {
          // 0. Add `courses` root category to unified categorization tree
          categorization: (defaults) => ({
            ...defaults,
            rootCategories: [
              ...(defaults?.rootCategories || []),
              { slug: 'courses', title: 'Course Categories' },
            ],
          }),
          // 1. Configure SEO plugin with custom title generator & extra collections
          seo: (defaults) => ({
            ...defaults,
            extraCollections: ['projects', 'courses'],
            generateTitle: ({ doc }: any) =>
              doc?.title ? `${doc.title} | Asaas Demo` : 'Asaas Demo',
            generateDescription: ({ doc }: any) =>
              doc?.description || doc?.summary || 'Powered by Asaas Foundation',
          }),
          // 2. Configure Redirects plugin with custom extra collections
          redirects: {
            extraCollections: ['projects', 'courses'],
            overrides: {
              admin: {
                group: {
                  en: 'Content',
                  ar: 'المحتوى',
                },
              },
            },
          },
          // 3. Configure Search plugin with custom beforeSync & extra collections
          search: (defaults) => ({
            ...defaults,
            extraCollections: ['projects', 'courses'],
            beforeSync: createSearchBeforeSync({
              extraFields: ['title', 'slug', 'summary'],
            }),
          }),
          // 4. Configure Social plugin with custom projects & courses collection rules
          social: (defaults) => ({
            ...defaults,
            collections: {
              ...defaults.collections,
              projects: defineSocialCollection({
                likes: true,
                ratings: true,
                reviews: true,
                shares: 'public',
              }),
              courses: defineSocialCollection({
                likes: true,
                favourites: true,
                ratings: true,
                reviews: true,
                shares: 'public',
              }),
            },
          }),
          // 5. Configure Reservations plugin settings
          reservations: {
            defaultBufferTime: 15,
          },
          // 6. Configure Collection Activity & Audit Deletions
          collectionActivity: {
            excludeCollections: ['deletion-logs'],
          },
          // 7. AI Copilot with Data Access Configuration
          // The AI is only aware of collections explicitly granted access via dataAccess.
          // Access levels: 'none' (hidden, default), 'read' (query only), 'propose' (read + propose changes)
          ai: {
            platformName: 'Asaas Demo',
            dataAccess: {
              collections: {
                // Demo app custom collections - grant AI access
                courses: {
                  access: 'propose',
                  description: 'Course catalog with enrollment tracking, pricing, and seat limits',
                  maxItemsPerProposal: 10,
                },
                'course-enrollments': {
                  access: 'read',
                  description: 'Student enrollment records for courses',
                  excludeFields: ['studentEmail'], // Hide PII from AI
                },
                projects: {
                  access: 'propose',
                  description: 'Portfolio projects and case studies',
                  maxItemsPerProposal: 20,
                },
                'projects-media': {
                  access: 'read',
                  description: 'Media files attached to projects',
                },
              },
            },
          },
          // 8. Real-time Communications & Notifications (inherits Asaas bilingual defaults + supports channel/template overrides)
          realtime: (defaults) => ({
            ...defaults,
            push: {
              ...(defaults?.push || {}),
              serviceWorkerPath: '/sw.js',
            },
            // To customize or localize specific Asaas templates from code:
            // templates: overrideAsaasNotificationTemplates({
            //   ORDER_PLACED: {
            //     email: { subject: 'Custom Order Confirmation — #{{orderNumber}}' },
            //   },
            // }),
          }),
          // 9. Enable GDPR Cookie Consent Banner
          marketing: {
            cookieConsent: { enabled: true },
          },
          // 10. Multisites Spoke Agent (connects to dev/multisites-hub on port 3040 by default;
          //     set ENABLE_MULTISITES_DEMO=true for standalone self-monitoring or MULTISITES_ENABLED=false to disable)
          ...(process.env.MULTISITES_ENABLED === 'false'
            ? {}
            : process.env.ENABLE_MULTISITES_DEMO === 'true'
              ? {
                  multisites: {
                    role: 'both' as const,
                    allowPrivateNetworks: true,
                    selfSiteUrl: getServerSideURL(),
                    hubUrl: getServerSideURL(),
                    siteId: process.env.MULTISITES_SITE_ID || 'asaas-demo-local',
                    signingSecret:
                      process.env.MULTISITES_SIGNING_SECRET ||
                      'ms_sec_local_demo_development_only_key_32c',
                    sso: { enabled: true },
                  },
                }
              : {
                  multisites: {
                    role: 'agent' as const,
                    allowPrivateNetworks: process.env.NODE_ENV !== 'production',
                    hubUrl: process.env.MULTISITES_HUB_URL || 'http://localhost:3040',
                    siteId: process.env.MULTISITES_SITE_ID || 'asaas-demo',
                    signingSecret:
                      process.env.MULTISITES_SIGNING_SECRET ||
                      'ms_sec_local_dev_asaas_demo_spoke_secret_32c',
                    useDbConfig: true,
                    sso: { enabled: true },
                  },
                }),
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
