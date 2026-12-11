import { CollectionConfig, PayloadRequest, Field } from 'payload'
import { categoryField } from '@bunyaan/payload-categorization'
import { adminOrEditor, onlyAdmin } from '../auth/roleChecks'
import { getNotificationsFromPayload } from '../utils/config'
import { NextResponse } from 'next/server'
import { subscribersLocales } from './subscribers.locales'
import { validateEmail, validateTextLength } from '../utils/validators'
import { sanitizeInput } from '../utils/sanitize'

/**
 * Options for creating the Subscribers collection.
 */
export interface SubscribersOptions {
  /**
   * Whether to include the category field (requires @bunyaan/payload-categorization).
   * @default true
   */
  enableCategories?: boolean
}

/**
 * Base fields for the Subscribers collection (without categories).
 */
export const subscribersBaseFields: Field[] = [
  {
    name: 'email',
    type: 'email',
    validate: validateEmail('Subscriber Email'),
    label: subscribersLocales.labelEmail,
    required: true,
    unique: true,
  },
  {
    name: 'name',
    type: 'text',
    label: subscribersLocales.labelName,
    required: false,
    maxLength: 128,
    validate: validateTextLength(128, 0, 'Subscriber Name'),
    hooks: {
      beforeChange: [({ value }) => (typeof value === 'string' ? sanitizeInput(value) : value)],
    },
  },
  {
    name: 'subscribedAt',
    type: 'date',
    label: subscribersLocales.labelSubscribedAt,
    required: true,
    defaultValue: () => new Date().toISOString(),
  },
  {
    name: 'status',
    type: 'select',
    label: subscribersLocales.labelStatus,
    options: [
      { label: subscribersLocales.labelActive, value: 'active' },
      { label: subscribersLocales.labelUnsubscribed, value: 'unsubscribed' },
    ],
    defaultValue: 'active',
    required: true,
  },
]

/**
 * Creates the fields array for Subscribers, optionally including categories.
 */
export function createSubscribersFields(options: SubscribersOptions = {}): Field[] {
  const { enableCategories = true } = options
  const fields = [...subscribersBaseFields]

  if (enableCategories) {
    fields.push(
      categoryField({
        rootSlug: 'newsletter',
        name: 'categories',
        hasMany: true,
        label: subscribersLocales.labelCategories,
        admin: {
          position: 'sidebar',
          description: subscribersLocales.descCategories,
        },
      }),
    )
  }

  return fields
}

/**
 * Creates a Subscribers collection config with configurable options.
 *
 * @example
 * ```typescript
 * // With default options (categories enabled)
 * const Subscribers = createSubscribersCollection()
 *
 * // Without categories
 * const Subscribers = createSubscribersCollection({ enableCategories: false })
 * ```
 *
 * @param options - Configuration options
 * @returns A CollectionConfig for subscribers
 */
export function createSubscribersCollection(options: SubscribersOptions = {}): CollectionConfig {
  const { enableCategories = true } = options
  return {
    slug: 'subscribers',
    labels: {
      singular: subscribersLocales.singularSubscriber,
      plural: subscribersLocales.pluralSubscribers,
    },
    trash: true,
    admin: {
      useAsTitle: 'email',
      defaultColumns: enableCategories
        ? ['email', 'name', 'status', 'categories', 'subscribedAt']
        : ['email', 'name', 'status', 'subscribedAt'],
      group: subscribersLocales.groupMarketing,
    },
    access: {
      create: () => true, // Allow public subscription
      read: adminOrEditor,
      update: adminOrEditor,
      delete: adminOrEditor,
    },
    fields: createSubscribersFields(options),
    timestamps: true,
    hooks: {
      beforeValidate: [
        ({ data }) => {
          if (data && typeof data.email === 'string') {
            data.email = data.email.trim().toLowerCase()
          }
          return data
        },
      ],
      afterRead: [
        ({ doc }) => {
          const unwrapLegacyLocalized = (val: unknown) => {
            if (val && typeof val === 'object' && !Array.isArray(val) && !(val instanceof Date)) {
              const obj = val as Record<string, unknown>
              return (
                (typeof obj.en === 'string' && obj.en) ||
                (typeof obj.ar === 'string' && obj.ar) ||
                Object.values(obj).find((v): v is string => typeof v === 'string' && v.length > 0) ||
                ''
              )
            }
            return val
          }
          if (doc) {
            if (doc.email && typeof doc.email === 'object') {
              doc.email = unwrapLegacyLocalized(doc.email)
            }
            if (doc.name && typeof doc.name === 'object') {
              doc.name = unwrapLegacyLocalized(doc.name)
            }
            if (doc.status && typeof doc.status === 'object') {
              doc.status = unwrapLegacyLocalized(doc.status)
            }
            if (doc.subscribedAt && typeof doc.subscribedAt === 'object' && !(doc.subscribedAt instanceof Date)) {
              doc.subscribedAt = unwrapLegacyLocalized(doc.subscribedAt)
            }
          }
          return doc
        },
      ],
      afterChange: [
        async ({ doc, operation, req }) => {
          if (operation === 'create') {
            try {
              const notif = getNotificationsFromPayload(req.payload)
              if (notif?.sendEmailForAdmins) {
                await notif.sendEmailForAdmins('NEWSLETTER_SIGNUP', doc, req.payload)
              }
            } catch {
              // notification is optional
            }
          }
          return doc
        },
      ],
    },
    endpoints: [
      {
        path: '/backup',
        method: 'get',
        handler: async (req: PayloadRequest) => {
          const { payload, user } = req

          if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 })
          }

          if (!onlyAdmin({ req })) {
            return new NextResponse(JSON.stringify({ error: 'Forbidden' }), {
              status: 403,
              headers: { 'Content-Type': 'application/json' },
            })
          }

          try {
            const subscribers = await payload.find({
              collection: 'subscribers',
            })
            const json = JSON.stringify(subscribers.docs, null, 2)
            return new NextResponse(json, {
              status: 200,
              headers: {
                'Content-Type': 'application/json',
                'Content-Disposition': 'attachment; filename="subscribers-backup.json"',
              },
            })
          } catch (error) {
            return new NextResponse(JSON.stringify({ error: 'Failed to export subscribers' }), {
              status: 500,
              headers: { 'Content-Type': 'application/json' },
            })
          }
        },
      },
    ],
  }
}

// ── Legacy exports for backward compatibility ────────────────────────────────

/**
 * Default fields for Subscribers collection (with categories enabled).
 * @deprecated Use `createSubscribersFields(options)` instead for configurable categories.
 */
export const subscribersFields: Field[] = createSubscribersFields({ enableCategories: true })

/**
 * Default Subscribers collection config (with categories enabled).
 * @deprecated Use `createSubscribersCollection(options)` instead for configurable options.
 */
export const Subscribers: CollectionConfig = createSubscribersCollection({ enableCategories: true })

export default Subscribers
