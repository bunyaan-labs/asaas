import crypto from 'crypto'
import type { CollectionConfig, Field } from 'payload'
import { onlyAdmin, currencyField, validateNonNegativeNumber } from '@/core'
import { sendAdminPaymentNotification } from '../utils/notifications'
import { PAYMENT_GATEWAYS } from '../types'
import { subscriptionsLocales } from './Subscriptions.locales'
import { getRoleChecks } from '@/auth/roleChecks'

/**
 * Generates a unique, cryptographically secure 32-character hexadecimal key
 * associated with each subscription (e.g. for external API access, software licensing, or tokenization).
 */
export function generateSubscriptionKey(): string {
  return crypto.randomBytes(16).toString('hex')
}

export const SUBSCRIPTION_STATUSES = [
  'incomplete',
  'incomplete_expired',
  'trialing',
  'active',
  'past_due',
  'canceled',
  'unpaid',
] as const
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number]

export const subscriptionsFields: Field[] = [
  {
    name: 'stripeSubscriptionId',
    type: 'text',
    unique: true,
    index: true,
    label: subscriptionsLocales.labelStripeSubscriptionId,
    admin: {
      readOnly: true,
    },
  },
  {
    name: 'stripeCustomerId',
    type: 'text',
    index: true,
    label: subscriptionsLocales.labelStripeCustomerId,
    admin: {
      readOnly: true,
      description: subscriptionsLocales.descriptionStripeCustomerId,
    },
  },
  {
    name: 'subscriptionKey',
    type: 'text',
    unique: true,
    index: true,
    label: subscriptionsLocales.labelSubscriptionKey,
    admin: {
      readOnly: true,
      position: 'sidebar',
      description: subscriptionsLocales.descriptionSubscriptionKey,
    },
  },
  {
    name: 'product',
    type: 'relationship',
    relationTo: 'products',
    index: true,
    label: subscriptionsLocales.labelProduct,
    admin: {
      readOnly: true,
      description: subscriptionsLocales.descriptionProduct,
    },
  },
  {
    name: 'order',
    type: 'relationship',
    relationTo: 'orders',
    index: true,
    label: { en: 'Initial Order', ar: 'طلب الشراء الأولي' },
    admin: {
      readOnly: true,
      position: 'sidebar',
      description: {
        en: 'The initial order generated when this subscription was purchased.',
        ar: 'طلب الشراء الأولي الذي تم إنشاؤه عند شراء هذا الاشتراك.',
      },
    },
  },
  {
    name: 'referenceId',
    type: 'text',
    unique: true,
    index: true,
    label: subscriptionsLocales.labelReferenceId,
    admin: {
      readOnly: true,
      description:
        'Generic reference ID for non-Stripe/Mollie subscriptions (e.g. offline, bank transfer, manual).',
    },
  },
  {
    name: 'mollieSubscriptionId',
    type: 'text',
    unique: true,
    index: true,
    label: subscriptionsLocales.labelMollieSubscriptionId,
    admin: {
      readOnly: true,
    },
  },
  {
    name: 'mollieCustomerId',
    type: 'text',
    label: subscriptionsLocales.labelMollieCustomerId,
    admin: {
      readOnly: true,
    },
  },
  {
    name: 'user',
    type: 'relationship',
    relationTo: 'users',
    required: false,
    index: true,
    label: subscriptionsLocales.labelUser,
  },
  {
    name: 'guestEmail',
    type: 'email',
    index: true,
    label: subscriptionsLocales.labelGuestEmail,
    admin: {
      readOnly: true,
      condition: (_, siblingData) => !siblingData?.user,
      description: subscriptionsLocales.descriptionGuestEmail,
    },
  },
  {
    name: 'status',
    type: 'select',
    required: true,
    index: true,
    label: subscriptionsLocales.labelStatus,
    options: SUBSCRIPTION_STATUSES.map((s) => ({
      label: { en: s.replace('_', ' ').toUpperCase(), ar: s },
      value: s,
    })),
  },
  {
    name: 'amount',
    type: 'number',
    required: true,
    min: 0,
    validate: validateNonNegativeNumber('Subscription Amount'),
    label: subscriptionsLocales.labelAmount,
    admin: {
      description: subscriptionsLocales.descriptionAmountPerBillingC,
    },
  },
  currencyField(),
  {
    name: 'interval',
    type: 'select',
    required: true,
    label: subscriptionsLocales.labelInterval,
    options: [
      { label: subscriptionsLocales.labelMonth, value: 'month' },
      { label: subscriptionsLocales.labelYear, value: 'year' },
      { label: subscriptionsLocales.labelWeek, value: 'week' },
      { label: subscriptionsLocales.labelDay, value: 'day' },
    ],
  },
  {
    name: 'paymentGateway',
    type: 'select',
    required: true,
    defaultValue: 'stripe',
    label: subscriptionsLocales.labelPaymentGateway,
    options: PAYMENT_GATEWAYS.map((g) => ({
      label: { en: g.replace('_', ' ').toUpperCase(), ar: g },
      value: g,
    })),
  },
  {
    name: 'currentPeriodStart',
    type: 'date',
    label: subscriptionsLocales.labelCurrentPeriodStart,
    admin: {
      position: 'sidebar',
    },
  },
  {
    name: 'currentPeriodEnd',
    type: 'date',
    label: subscriptionsLocales.labelCurrentPeriodEnd,
    admin: {
      position: 'sidebar',
    },
  },
  {
    name: 'canceledAt',
    type: 'date',
    label: subscriptionsLocales.labelCanceledAt,
    admin: {
      position: 'sidebar',
    },
  },
  {
    name: 'metadata',
    type: 'json',
    label: subscriptionsLocales.labelMetadata,
    admin: {
      readOnly: true,
    },
  },
]

export const Subscriptions: CollectionConfig = {
  slug: 'subscriptions',
  labels: {
    singular: subscriptionsLocales.singularSubscription,
    plural: subscriptionsLocales.pluralSubscriptions,
  },

  access: {
    admin: ({ req }) => getRoleChecks().isAdmin(req.user),
    create: onlyAdmin,
    read: ({ req }) => {
      if (!req.user) return false
      if (getRoleChecks().isAdmin(req.user)) return true
      return { user: { equals: req.user.id } }
    },
    update: onlyAdmin,
    delete: onlyAdmin,
  },

  admin: {
    group: subscriptionsLocales.groupPayments,
    defaultColumns: [
      'user',
      'guestEmail',
      'product',
      'subscriptionKey',
      'status',
      'amount',
      'currency',
      'interval',
      'currentPeriodEnd',
    ],
    useAsTitle: 'stripeSubscriptionId',
    description: subscriptionsLocales.descriptionTrackActive_Cancel,
  },

  timestamps: true,

  fields: [...subscriptionsFields],
  hooks: {
    beforeValidate: [
      ({ data, operation }) => {
        if (operation === 'create' && data && !data.subscriptionKey) {
          data.subscriptionKey = generateSubscriptionKey()
        }
        return data
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, operation, req }) => {
        if (operation === 'create') {
          if (doc.status === 'active')
            await sendAdminPaymentNotification('SUBSCRIPTION_CREATED', { doc, payload: req.payload })
          if (doc.status === 'canceled')
            await sendAdminPaymentNotification('SUBSCRIPTION_CANCELLED', { doc, payload: req.payload })
        }
        if (operation === 'update' && doc.status !== previousDoc?.status) {
          if (doc.status === 'active')
            await sendAdminPaymentNotification('SUBSCRIPTION_CREATED', { doc, payload: req.payload })
          if (doc.status === 'canceled')
            await sendAdminPaymentNotification('SUBSCRIPTION_CANCELLED', { doc, payload: req.payload })
        }
        return doc
      },
    ],
  },
}
