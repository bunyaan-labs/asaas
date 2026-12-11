import type { CollectionConfig, Field } from 'payload'
import { stripeConnectedAccountsLocales } from './StripeConnectedAccounts.locales'
import { getRoleChecks } from '@/auth/roleChecks'

/**
 * StripeConnectedAccounts collection
 *
 * Stores one document per user who has connected their Stripe Express account.
 *
 * Design decisions:
 *  - One document per user (enforced by the unique index on `user`)
 *  - Multi-tenant ready: the `tenant` field is commented out below — uncomment it
 *    when the Payload multi-tenant plugin is activated. All queries should then
 *    include a `tenant` filter alongside the `user` filter.
 *  - Access: users can read/disconnect their own record; admins can read all
 *  - Create/Update: only via the OAuth flow (API routes) — not through the admin UI
 *
 * When multi-tenant plugin is activated:
 *   1. Uncomment the `tenant` field below
 *   2. Change the unique index from `user` to `[user, tenant]`
 *   3. Pass `tenantId` through the OAuth state cookie
 *   4. Filter by `{ user, tenant }` in all queries
 */
export const stripeConnectedAccountsFields: Field[] = [
  // ── User relation ──────────────────────────────────────────────────────
  {
    name: 'user',
    type: 'relationship',
    relationTo: 'users',
    required: true,
    unique: true, // One connected account per user
    // When multi-tenant is activated: change to unique: false and add a
    // compound unique index on [user, tenant] via the DB adapter options.
    label: stripeConnectedAccountsLocales.labelUser,
    admin: { readOnly: true },
  },

  // ── Multi-tenant placeholder ───────────────────────────────────────────
  // Uncomment when Payload multi-tenant plugin is activated:
  // {
  //   name: 'tenant',
  //   type: 'relationship',
  //   relationTo: 'tenants',
  //   required: true,
  //   label: { en: 'Tenant', ar: 'المستأجر' },
  //   admin: { readOnly: true },
  // },

  // ── Stripe account data (set by OAuth callback, read-only in admin UI) ─
  {
    name: 'connectedAccountId',
    type: 'text',
    required: true,
    label: stripeConnectedAccountsLocales.labelConnectedAccountId,
    admin: {
      readOnly: true,
      description: 'Stripe Express account ID (acct_…). Set automatically by the OAuth flow.',
    },
  },
  {
    name: 'connectedAccountStatus',
    type: 'select',
    required: true,
    defaultValue: 'disconnected',
    label: stripeConnectedAccountsLocales.labelConnectedAccountStatus,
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
    label: stripeConnectedAccountsLocales.labelConnectedAccountName,
    admin: {
      readOnly: true,
      description: 'Populated from Stripe after connecting.',
    },
  },
  {
    name: 'connectedAccountEmail',
    type: 'email',
    label: stripeConnectedAccountsLocales.labelConnectedAccountEmail,
    admin: { readOnly: true },
  },
  {
    name: 'chargesEnabled',
    type: 'checkbox',
    defaultValue: false,
    label: stripeConnectedAccountsLocales.labelChargesEnabled,
    admin: {
      readOnly: true,
      description: 'Whether this account can accept payments. Synced from Stripe.',
    },
  },
  {
    name: 'payoutsEnabled',
    type: 'checkbox',
    defaultValue: false,
    label: stripeConnectedAccountsLocales.labelPayoutsEnabled,
    admin: {
      readOnly: true,
      description: 'Whether this account can receive payouts. Synced from Stripe.',
    },
  },
  {
    name: 'connectedAt',
    type: 'date',
    label: stripeConnectedAccountsLocales.labelConnectedAt,
    admin: { readOnly: true },
  },

  // ── Optional per-account fee override ─────────────────────────────────
  // If set, overrides the platform-level platformFeePercent from payment-settings.
  // Useful for giving specific users a custom fee rate.
  {
    name: 'platformFeeOverride',
    type: 'number',
    label: stripeConnectedAccountsLocales.labelPlatformFeeOverride,
    min: 0,
    max: 100,
    admin: {
      description:
        'If set, overrides the global Platform Fee (%) for this specific account. Leave blank to use the global setting.',
      step: 0.1,
      condition: (_, { user }) => getRoleChecks().isAdmin(user), // Admin-only field
    },
  },
]

export const StripeConnectedAccounts: CollectionConfig = {
  slug: 'stripe-connected-accounts',
  labels: {
    singular: stripeConnectedAccountsLocales.singularStripeConnectedAcc,
    plural: stripeConnectedAccountsLocales.pluralStripeConnectedAcc,
  },
  admin: {
    group: stripeConnectedAccountsLocales.groupPayments,
    useAsTitle: 'connectedAccountName',
    defaultColumns: ['user', 'connectedAccountName', 'connectedAccountStatus', 'connectedAt'],
    description: 'Stripe Express accounts connected by users via OAuth.',
    hidden: ({ user }) =>
      !process.env.STRIPE_CONNECT_CLIENT_ID?.trim() || !user || !getRoleChecks().isAdmin(user),
  },
  access: {
    // Admins can read all connected accounts; users can only read their own
    read: ({ req }) => {
      if (!req.user) return false
      if (getRoleChecks().isAdmin(req.user)) return true
      return { user: { equals: req.user.id } }
    },
    // Only admins can see in the admin panel list; members connect via frontend
    admin: ({ req }) =>
      Boolean(process.env.STRIPE_CONNECT_CLIENT_ID?.trim() && getRoleChecks().isAdmin(req.user)),
    // Creation and update are done exclusively via the OAuth API routes
    create: () => false,
    update: () => false,
    // Users can request disconnect of their own account via the API route
    // Direct collection deletes are admin-only
    delete: ({ req }) => {
      if (!req.user) return false
      return getRoleChecks().isAdmin(req.user)
    },
  },
  fields: [...stripeConnectedAccountsFields],
  timestamps: true,
}
