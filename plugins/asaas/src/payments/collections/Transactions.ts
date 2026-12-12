import type { CollectionConfig, Field } from 'payload'
import { randomBytes } from 'node:crypto'
import { onlyAdmin } from '@/core'
import { sendAdminPaymentNotification } from '../utils/notifications'
import {
  TRANSACTION_TYPES,
  TRANSACTION_STATUSES,
  PAYMENT_GATEWAYS,
  PAYMENT_METHODS,
} from '../types'
import { currencyField } from '@/core'
import { transactionsLocales } from './Transactions.locales'
import { validateNonNegativeNumber } from '@/core'
import { getRoleChecks } from '@/auth/roleChecks'

export const transactionsFields: Field[] = [
  {
    name: 'stripePaymentIntentId',
    type: 'text',
    index: true,
    label: transactionsLocales.labelStripePaymentIntentId,
    admin: {
      readOnly: true,
    },
  },
  {
    name: 'paypalOrderId',
    label: transactionsLocales.labelPaypalOrderId,
    type: 'text',
    admin: {
      condition: (_, siblingData) => siblingData?.paymentGateway === 'paypal',
      readOnly: true,
    },
  },
  {
    name: 'molliePaymentId',
    label: transactionsLocales.labelMolliePaymentId,
    type: 'text',
    admin: {
      condition: (_, siblingData) => siblingData?.paymentGateway === 'mollie',
      readOnly: true,
    },
  },
  {
    name: 'mollieRefundId',
    label: transactionsLocales.labelMollieRefundId,
    type: 'text',
    admin: {
      condition: (_, siblingData) =>
        siblingData?.paymentGateway === 'mollie' && siblingData?.type === 'refund',
      readOnly: true,
    },
  },
  {
    name: 'metadata',
    type: 'json',
    label: transactionsLocales.labelMetadata,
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
    label: transactionsLocales.labelUser,
    admin: {
      description: transactionsLocales.descriptionTheUserWhoMadeTh,
      readOnly: true,
    },
  },

  {
    name: 'type',
    type: 'select',
    required: true,
    index: true,
    label: transactionsLocales.labelType,
    options: TRANSACTION_TYPES.map((t) => ({
      label: { en: t.charAt(0).toUpperCase() + t.slice(1), ar: t },
      value: t,
    })),
    admin: {
      description: transactionsLocales.descriptionCharge__MoneyIn,
      readOnly: true,
    },
  },
  {
    name: 'amount',
    type: 'number',
    required: true,
    min: 0,
    validate: validateNonNegativeNumber('Transaction Amount'),
    label: transactionsLocales.labelAmount,
    admin: {
      description: transactionsLocales.descriptionPositiveForIncome,
      readOnly: true,
    },
  },
  currencyField(),
  {
    name: 'status',
    type: 'select',
    required: true,
    index: true,
    defaultValue: 'pending',
    label: transactionsLocales.labelStatus,
    options: TRANSACTION_STATUSES.map((s) => ({
      label: { en: s.charAt(0).toUpperCase() + s.slice(1), ar: s },
      value: s,
    })),
    admin: {
      readOnly: true,
    },
  },

  {
    name: 'paymentGateway',
    type: 'select',
    required: true,
    label: transactionsLocales.labelPaymentGateway,
    options: PAYMENT_GATEWAYS.map((g) => ({
      label: { en: g.replace('_', ' ').toUpperCase(), ar: g },
      value: g,
    })),
    admin: {
      readOnly: true,
    },
  },
  {
    name: 'paymentMethod',
    type: 'select',
    label: transactionsLocales.labelPaymentMethod,
    options: PAYMENT_METHODS.map((m) => ({
      label: { en: m.replace('_', ' '), ar: m },
      value: m,
    })),
    admin: {
      description: transactionsLocales.descriptionTheSpecificMethod,
      readOnly: true,
    },
  },

  {
    name: 'reference',
    type: 'text',
    unique: true,
    index: true,
    label: transactionsLocales.labelReference,
    admin: {
      description: transactionsLocales.descriptionHumanReadableRefer,
      readOnly: true,
    },
  },
  {
    name: 'processedAt',
    type: 'date',
    label: transactionsLocales.labelProcessedAt,
    admin: {
      description: transactionsLocales.descriptionWhenTheTransaction,
      position: 'sidebar',
      readOnly: true,
    },
  },

  {
    name: 'acceptTerms',
    label: transactionsLocales.labelAcceptTerms,
    type: 'checkbox',
    required: true,
    defaultValue: true,
    admin: {
      readOnly: true,
    },
  },
  {
    name: 'refundAction',
    type: 'ui',
    admin: {
      components: {
        Field: '@bunyaan/asaas/admin/RefundActionField#RefundActionField',
      },
      position: 'sidebar',
    },
  },
]

export const Transactions: CollectionConfig = {
  slug: 'transactions',
  labels: {
    singular: transactionsLocales.singularTransaction,
    plural: transactionsLocales.pluralTransactions,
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
    delete: () => false,
  },

  admin: {
    group: transactionsLocales.groupPayments,
    defaultColumns: [
      'reference',
      'type',
      'amount',
      'status',
      'paymentGateway',
      'paymentMethod',
      'createdAt',
    ],
    useAsTitle: 'reference',
    description: transactionsLocales.descriptionFinancialLedger_Re,
  },

  timestamps: true,

  fields: [...transactionsFields],

  hooks: {
    beforeChange: [
      ({ data, operation }) => {
        if (operation === 'create' && data && !data.reference) {
          const now = new Date()
          const year = now.getFullYear()
          const random = randomBytes(3).toString('hex').slice(0, 5).toUpperCase()
          data.reference = `LTX-${year}-${random}`
        }
        // Set processedAt when status transitions to 'completed'
        if (operation === 'update' && data && data.status === 'completed' && !data.processedAt) {
          data.processedAt = new Date().toISOString()
        }
        return data
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, operation, req }) => {
        // Refund transactions are accompanied by an explicit `refunds` doc & `REFUND_PROCESSED` alert.
        if (doc?.type === 'refund') return doc

        if (operation === 'create') {
          if (doc.status === 'completed')
            await sendAdminPaymentNotification('TRANSACTION_COMPLETED', {
              doc,
              payload: req.payload,
            })
          if (doc.status === 'failed')
            await sendAdminPaymentNotification('TRANSACTION_FAILED', { doc, payload: req.payload })
        }
        if (operation === 'update' && doc.status !== previousDoc?.status) {
          if (doc.status === 'completed')
            await sendAdminPaymentNotification('TRANSACTION_COMPLETED', {
              doc,
              payload: req.payload,
            })
          if (doc.status === 'failed')
            await sendAdminPaymentNotification('TRANSACTION_FAILED', { doc, payload: req.payload })
        }

        // When an admin confirms a pending offline transaction → activate linked subscriptions
        if (
          operation === 'update' &&
          previousDoc?.status === 'pending' &&
          doc.status === 'completed'
        ) {
          try {
            const transactionId = doc.id
            const isOfflineGateway = ['bank_transfer', 'moneyTransfer', 'cash'].includes(
              doc.paymentGateway || '',
            )
            if (!isOfflineGateway) return doc

            // Find subscriptions linked to this transaction via metadata
            const subs = await req.payload.find({
              collection: 'subscriptions',
              where: {
                'metadata.transactionId': { equals: transactionId },
                status: { in: ['unpaid', 'incomplete'] },
              },
              limit: 10,
              depth: 0,
            })

            for (const sub of subs.docs) {
              await req.payload.update({
                collection: 'subscriptions',
                id: sub.id,
                data: { status: 'active' },
              })
              req.payload.logger.info(
                `[Transactions hook] Activated subscription ${sub.id} after offline transaction ${transactionId} confirmed`,
              )
            }
          } catch (err) {
            req.payload.logger.error(`[Transactions hook] Failed to activate subscriptions: ${err}`)
          }
        }
        return doc
      },
    ],
  },
}
