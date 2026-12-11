import type { CollectionConfig, Field } from 'payload'
import { mollieConnectedAccountsLocales } from './MollieConnectedAccounts.locales'
import { getRoleChecks } from '@/auth/roleChecks'

/**
 * MollieConnectedAccounts collection
 *
 * Stores one document per user who has connected their Mollie account via OAuth.
 *
 * Design decisions:
 *  - One document per user (enforced by the unique index on `user`)
 *  - Multi-tenant ready: uncomment `tenant` field when activated.
 */
export const mollieConnectedAccountsFields: Field[] = [
  {
    name: 'user',
    type: 'relationship',
    relationTo: 'users',
    required: true,
    unique: true,
    label: mollieConnectedAccountsLocales.labelUser,
    admin: { readOnly: true },
  },
  // {
  //   name: 'tenant',
  //   type: 'relationship',
  //   relationTo: 'tenants',
  //   required: true,
  //   label: { en: 'Tenant', ar: 'المستأجر' },
  //   admin: { readOnly: true },
  // },
  {
    name: 'connectedAccountId',
    type: 'text',
    required: true,
    label: mollieConnectedAccountsLocales.labelConnectedAccountId,
    admin: {
      readOnly: true,
      description: 'Mollie profile ID (pfl_…) or org ID (org_…). Set automatically by OAuth flow.',
    },
  },
  {
    name: 'connectedAccountStatus',
    type: 'select',
    required: true,
    defaultValue: 'disconnected',
    label: mollieConnectedAccountsLocales.labelConnectedAccountStatus,
    options: [
      { label: 'Connected', value: 'connected' },
      { label: 'Restricted', value: 'restricted' },
      { label: 'Disconnected', value: 'disconnected' },
    ],
    admin: { readOnly: true },
  },
  {
    name: 'connectedAccountName',
    type: 'text',
    label: mollieConnectedAccountsLocales.labelConnectedAccountName,
    admin: {
      readOnly: true,
      description: 'Populated from Mollie after connecting.',
    },
  },
  {
    name: 'connectedAccountEmail',
    type: 'email',
    label: mollieConnectedAccountsLocales.labelConnectedAccountEmail,
    admin: { readOnly: true },
  },
  {
    name: 'paymentsEnabled',
    type: 'checkbox',
    defaultValue: false,
    label: mollieConnectedAccountsLocales.labelPaymentsEnabled,
    admin: {
      readOnly: true,
      description: 'Whether this account can accept payments.',
    },
  },
  {
    name: 'connectedAt',
    type: 'date',
    label: mollieConnectedAccountsLocales.labelConnectedAt,
    admin: { readOnly: true },
  },
  {
    name: 'platformFeeOverride',
    type: 'number',
    label: mollieConnectedAccountsLocales.labelPlatformFeeOverride,
    min: 0,
    max: 100,
    admin: {
      description:
        'If set, overrides the global Platform Fee (%) for this specific account. Leave blank to use the global setting.',
      step: 0.1,
      condition: (_, { user }) => getRoleChecks().isAdmin(user),
    },
  },
]

export const MollieConnectedAccounts: CollectionConfig = {
  slug: 'mollie-connected-accounts',
  labels: {
    singular: mollieConnectedAccountsLocales.singularMollieConnectedAcc,
    plural: mollieConnectedAccountsLocales.pluralMollieConnectedAcc,
  },
  admin: {
    group: mollieConnectedAccountsLocales.groupPayments,
    useAsTitle: 'connectedAccountName',
    defaultColumns: ['user', 'connectedAccountName', 'connectedAccountStatus', 'connectedAt'],
    description: 'Mollie accounts connected by users via OAuth.',
    hidden: ({ user }) =>
      !(process.env.MOLLIE_CLIENT_ID || process.env.MOLLIE_CONNECT_CLIENT_ID)?.trim() ||
      !user ||
      !getRoleChecks().isAdmin(user),
  },
  access: {
    read: ({ req }) => {
      if (!req.user) return false
      if (getRoleChecks().isAdmin(req.user)) return true
      return { user: { equals: req.user.id } }
    },
    admin: ({ req }) =>
      Boolean(
        (process.env.MOLLIE_CLIENT_ID || process.env.MOLLIE_CONNECT_CLIENT_ID)?.trim() &&
          getRoleChecks().isAdmin(req.user),
      ),
    create: () => false,
    update: () => false,
    delete: ({ req }) => {
      if (!req.user) return false
      return getRoleChecks().isAdmin(req.user)
    },
  },
  fields: [...mollieConnectedAccountsFields],
  timestamps: true,
}
