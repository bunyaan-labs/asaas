import { APIError, type Field, type FieldAccess, type GlobalConfig } from 'payload'
import { onlyAdmin } from '@/core'
import { paymentsLocales } from './config.locales'
import { getRoleChecks } from '@/auth/roleChecks'
import { resolveMollieOperatingMode, resolveStripeOperatingMode } from './utils/expressGateway'
import {
  resolveStripeGeoCompliance,
  STRIPE_GEO_BLOCKED_MESSAGE,
} from './utils/stripeGeoCompliance'

const onlyAdminFieldAccess: FieldAccess = ({ req }) => {
  if (!req.user) return false
  return Boolean(getRoleChecks().isAdmin(req.user))
}

const serverOnlySecretFieldAccess: FieldAccess = () => false

function buildStripeExpressSlotGroup(name: 'expressTest' | 'expressLive'): Field {
  return {
    name,
    type: 'group',
    admin: { hidden: true },
    fields: [
      {
        name: 'siteId',
        type: 'text',
        admin: { hidden: true, readOnly: true },
      },
      {
        name: 'gatewaySecret',
        type: 'text',
        access: {
          read: serverOnlySecretFieldAccess,
          update: serverOnlySecretFieldAccess,
        },
        admin: { hidden: true, readOnly: true },
      },
      {
        name: 'accountId',
        type: 'text',
        admin: { hidden: true, readOnly: true },
      },
      {
        name: 'accountName',
        type: 'text',
        admin: { hidden: true, readOnly: true },
      },
      {
        name: 'accountEmail',
        type: 'email',
        admin: { hidden: true, readOnly: true },
      },
      {
        name: 'publishableKey',
        type: 'text',
        admin: { hidden: true, readOnly: true },
      },
      {
        name: 'chargesEnabled',
        type: 'checkbox',
        defaultValue: false,
        admin: { hidden: true, readOnly: true },
      },
      {
        name: 'payoutsEnabled',
        type: 'checkbox',
        defaultValue: false,
        admin: { hidden: true, readOnly: true },
      },
      {
        name: 'status',
        type: 'select',
        defaultValue: 'unconnected',
        options: [
          { label: 'Unconnected', value: 'unconnected' },
          { label: 'Connected', value: 'connected' },
          { label: 'Restricted', value: 'restricted' },
          { label: 'Disconnected', value: 'disconnected' },
        ],
        admin: { hidden: true, readOnly: true },
      },
    ],
  }
}

function buildHiddenExpressFields(provider: 'stripe' | 'mollie'): Field[] {
  const isStripe = provider === 'stripe'
  return [
    {
      name: 'expressSiteId',
      type: 'text',
      admin: { hidden: true, readOnly: true },
    },
    {
      name: 'expressGatewaySecret',
      type: 'text',
      access: {
        read: serverOnlySecretFieldAccess,
        update: serverOnlySecretFieldAccess,
      },
      admin: { hidden: true, readOnly: true },
    },
    {
      name: 'expressAccountId',
      type: 'text',
      admin: { hidden: true, readOnly: true },
    },
    {
      name: 'expressAccountName',
      type: 'text',
      admin: { hidden: true, readOnly: true },
    },
    {
      name: 'expressAccountEmail',
      type: 'email',
      admin: { hidden: true, readOnly: true },
    },
    ...(isStripe
      ? ([
          {
            name: 'expressPublishableKey',
            type: 'text',
            admin: { hidden: true, readOnly: true },
          },
          {
            name: 'expressChargesEnabled',
            type: 'checkbox',
            defaultValue: false,
            admin: { hidden: true, readOnly: true },
          },
          {
            name: 'expressPayoutsEnabled',
            type: 'checkbox',
            defaultValue: false,
            admin: { hidden: true, readOnly: true },
          },
          {
            // Intentionally no defaultValue so existing pre-dual-mode production stores
            // are inferred from expressPublishableKey (pk_live_ -> 'live') instead of coerced to 'test'.
            name: 'expressEnvironment',
            type: 'select',
            options: [
              { label: 'Test Mode', value: 'test' },
              { label: 'Live Mode', value: 'live' },
            ],
            admin: { hidden: true, readOnly: true },
          },
          buildStripeExpressSlotGroup('expressTest'),
          buildStripeExpressSlotGroup('expressLive'),
        ] as Field[])
      : ([
          {
            name: 'expressPaymentsEnabled',
            type: 'checkbox',
            defaultValue: false,
            admin: { hidden: true, readOnly: true },
          },
        ] as Field[])),
    {
      name: 'expressStatus',
      type: 'select',
      defaultValue: 'unconnected',
      options: [
        { label: 'Unconnected', value: 'unconnected' },
        { label: 'Connected', value: 'connected' },
        { label: 'Restricted', value: 'restricted' },
        { label: 'Disconnected', value: 'disconnected' },
      ],
      admin: { hidden: true, readOnly: true },
    },
  ]
}

export const PaymentSettings: GlobalConfig = {
  slug: 'payment-settings',
  label: paymentsLocales.labelPaymentSetting,
  admin: {
    hidden: ({ user }) => !user || !getRoleChecks().isAdmin(user),
  },
  access: {
    read: onlyAdmin,
    update: ({ req }) => Boolean(onlyAdmin({ req })),
  },
  hooks: {
    beforeChange: [
      async ({ data, originalDoc, req }) => {
        const enablingStripe =
          Boolean(data?.stripe?.enabled) && !Boolean(originalDoc?.stripe?.enabled)
        const connectingExpress =
          (Boolean(data?.stripe?.expressAccountId) &&
            data?.stripe?.expressAccountId !== originalDoc?.stripe?.expressAccountId) ||
          (Boolean(data?.stripe?.expressTest?.accountId) &&
            data?.stripe?.expressTest?.accountId !== originalDoc?.stripe?.expressTest?.accountId) ||
          (Boolean(data?.stripe?.expressLive?.accountId) &&
            data?.stripe?.expressLive?.accountId !== originalDoc?.stripe?.expressLive?.accountId)

        if ((enablingStripe || connectingExpress) && req?.headers) {
          const geo = await resolveStripeGeoCompliance(req.headers)
          if (!geo.allowed) {
            throw new APIError(STRIPE_GEO_BLOCKED_MESSAGE, 403)
          }
        }

        return data
      },
    ],
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        // ── Stripe Express / Direct / Marketplace ─────────────────────────────
        {
          name: 'stripe',
          label: paymentsLocales.labelStripe,
          fields: [
            {
              name: 'enabled',
              type: 'checkbox',
              label: paymentsLocales.labelEnabled,
              defaultValue: false,
              admin: {
                description:
                  'Accept card & wallet payments via Stripe. Connects via Stripe Express by default, or uses your STRIPE_SECRET_KEY in .env for Direct Mode.',
              },
            },

            // ── Platform fee & merchant — only shown in Self-Hosted Marketplace Connect (.env has STRIPE_SECRET_KEY + STRIPE_CONNECT_CLIENT_ID) ──
            {
              name: 'platformFeePercent',
              type: 'number',
              label: paymentsLocales.labelPlatformFeePercent,
              defaultValue: 0,
              min: 0,
              max: 100,
              admin: {
                condition: () => resolveStripeOperatingMode() === 'platform',
                description:
                  'Percentage of each transaction credited to the platform account (e.g. 2 = 2%). Individual accounts can override this in the Stripe Connected Accounts collection.',
                step: 0.1,
              },
            },
            {
              name: 'merchantUserId',
              type: 'relationship',
              relationTo: 'users',
              label: paymentsLocales.labelMerchantUserId,
              admin: {
                condition: () => resolveStripeOperatingMode() === 'platform',
                description:
                  'The member whose connected Stripe Express account receives store payments from checkout. Select a user who has connected their Stripe account via the frontend.',
              },
            },

            // ── Mode & Express Connect panel ───────────────────────────────────
            {
              name: 'connectedAccountId',
              type: 'text',
              label: paymentsLocales.labelConnectedAccountId,
              admin: {
                readOnly: true,
                description: 'Current Stripe operating mode.',
                components: {
                  Field: '@bunyaan/asaas/admin/StripeConnectFieldServer#StripeConnectFieldServer',
                },
              },
            },
            ...buildHiddenExpressFields('stripe'),
          ],
        },

        // ── Bank Transfer ───────────────────────────────────────────────────
        {
          name: 'bankTransfer',
          label: paymentsLocales.labelBankTransfer,
          fields: [
            {
              name: 'enabled',
              type: 'checkbox',
              label: paymentsLocales.labelEnabled1,
              defaultValue: false,
              admin: { description: 'Allow users to make payments using bank transfer' },
            },
            {
              name: 'bankName',
              type: 'text',
              required: false,
              label: paymentsLocales.labelBankName,
            },
            {
              name: 'accountHolderName',
              type: 'text',
              required: false,
              access: {
                read: onlyAdminFieldAccess,
              },
              label: paymentsLocales.labelAccountHolderName,
            },
            {
              name: 'accountNumber',
              type: 'text',
              required: false,
              access: {
                read: onlyAdminFieldAccess,
              },
              label: paymentsLocales.labelAccountNumber,
            },
            {
              name: 'sortCode',
              type: 'text',
              required: false,
              access: {
                read: onlyAdminFieldAccess,
              },
              label: paymentsLocales.labelSortCode,
            },
            {
              name: 'iban',
              type: 'text',
              required: false,
              access: {
                read: onlyAdminFieldAccess,
              },
              label: paymentsLocales.labelIban,
            },
            {
              name: 'swiftCode',
              type: 'text',
              required: false,
              access: {
                read: onlyAdminFieldAccess,
              },
              label: paymentsLocales.labelSwiftCode,
            },
          ],
        },

        // ── PayPal ──────────────────────────────────────────────────────────
        {
          name: 'paypal',
          label: paymentsLocales.labelPaypal,
          fields: [
            {
              name: 'enabled',
              type: 'checkbox',
              label: paymentsLocales.labelEnabled2,
              defaultValue: false,
              admin: { description: 'Allow users to make payments using Paypal' },
            },
            {
              name: 'clientId',
              type: 'text',
              required: false,
              label: paymentsLocales.labelClientId,
            },
            {
              name: 'clientSecret',
              type: 'text',
              required: false,
              label: paymentsLocales.labelClientSecret,
              access: { read: ({ req }) => Boolean(onlyAdmin({ req })) },
            },
            {
              name: 'secretId',
              type: 'text',
              required: false,
              label: paymentsLocales.labelSecretId,
              access: { read: ({ req }) => Boolean(onlyAdmin({ req })) },
            },
            {
              name: 'webhookSecret',
              type: 'text',
              required: false,
              label: paymentsLocales.labelWebhookSecret,
              access: { read: ({ req }) => Boolean(onlyAdmin({ req })) },
            },
          ],
        },

        // ── Mollie Express / Direct / Marketplace ─────────────────────────────
        {
          name: 'mollie',
          label: paymentsLocales.labelMollie,
          fields: [
            {
              name: 'enabled',
              type: 'checkbox',
              label: paymentsLocales.labelEnabled3,
              defaultValue: false,
              admin: {
                description:
                  'Accept European & global payments via Mollie. Connects via Mollie Express by default, or uses your MOLLIE_API_KEY in .env for Direct Mode.',
              },
            },
            {
              name: 'apiKey',
              type: 'text',
              required: false,
              label: paymentsLocales.labelApiKey,
              access: { read: serverOnlySecretFieldAccess },
              admin: {
                hidden: true,
                description: 'Legacy field; configure MOLLIE_API_KEY in .env for Direct Mode.',
              },
            },
            {
              name: 'platformFeePercent',
              type: 'number',
              label: paymentsLocales.labelPlatformFeePercent,
              defaultValue: 0,
              min: 0,
              max: 100,
              admin: {
                condition: () => resolveMollieOperatingMode() === 'platform',
                description:
                  'Percentage of each transaction credited to the platform account (e.g. 2 = 2%). Individual accounts can override this in the Mollie Connected Accounts collection.',
                step: 0.1,
              },
            },
            {
              name: 'merchantUserId',
              type: 'relationship',
              relationTo: 'users',
              label: paymentsLocales.labelMerchantUserId1,
              admin: {
                condition: () => resolveMollieOperatingMode() === 'platform',
                description:
                  'The member whose connected Mollie account receives store payments from checkout. Select a user who has connected their Mollie account via the frontend.',
              },
            },
            {
              name: 'connectedAccountId',
              type: 'text',
              label: paymentsLocales.labelMollieMode,
              admin: {
                readOnly: true,
                description: 'Current Mollie operating mode.',
                components: {
                  Field: '@bunyaan/asaas/admin/MollieConnectFieldServer#MollieConnectFieldServer',
                },
              },
            },
            ...buildHiddenExpressFields('mollie'),
          ],
        },

        // ── Money Transfer ──────────────────────────────────────────────────
        {
          name: 'moneyTransfer',
          label: paymentsLocales.labelMoneyTransfer,
          fields: [
            {
              name: 'enabled',
              type: 'checkbox',
              label: paymentsLocales.labelEnabled4,
              defaultValue: false,
              admin: { description: 'Allow users to make payments using money transfer' },
            },
            {
              name: 'serviceName',
              type: 'text',
              required: false,
              label: paymentsLocales.labelServiceName,
            },
            {
              name: 'serviceInstructions',
              type: 'richText',
              required: false,
              label: paymentsLocales.labelServiceInstructions,
            },
          ],
        },

        // ── Cash ────────────────────────────────────────────────────────────
        {
          name: 'cash',
          label: paymentsLocales.labelCash,
          fields: [
            {
              name: 'enabledInstantCash',
              type: 'checkbox',
              label: paymentsLocales.labelEnabledInstantCash,
              defaultValue: false,
              admin: { description: 'Allow users to pay in cash immediately.' },
            },
            {
              name: 'enabledCashOnDelivery',
              type: 'checkbox',
              label: paymentsLocales.labelEnabledCashOnDelivery,
              defaultValue: false,
              admin: { description: 'Allow users to pay in cash upon delivery.' },
            },
            {
              name: 'cashOnDeliveryInstructions',
              type: 'richText',
              required: false,
              label: paymentsLocales.labelCashOnDeliveryInstructions,
            },
          ],
        },
      ],
    },
  ],
}
