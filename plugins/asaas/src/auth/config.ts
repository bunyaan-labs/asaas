import {
  getManagedUserCollections,
  mergeUserDeletionPoliciesWithCollections,
  normalizePolicies,
} from '@/auth/userDeletionPolicy'
import { getRoleChecks } from '@/auth/roleChecks'
import { clearTwoFactorEnrollments, resolveMemberTwoFactorMode } from '@/auth/twoFactorPolicy'
import { onlyAdmin } from '@/core'
import type { GlobalConfig } from 'payload'
import { authLocales } from './config.locales'

type UserDeletionPolicyValue = {
  collection?: string
  replacementUser?: string | null
  strategy?: 'anonymize' | 'delete' | 'keep' | 'reassign' | null
}

const mergePoliciesFromConfig = ({
  collections,
  policies,
}: {
  collections?: Parameters<typeof getManagedUserCollections>[0]
  policies?: UserDeletionPolicyValue[] | null
}) => {
  return mergeUserDeletionPoliciesWithCollections({
    collections,
    policies,
  })
}

const resolvePoliciesFromConfig = ({
  collections,
  policies,
}: {
  collections?: Parameters<typeof getManagedUserCollections>[0]
  policies?: UserDeletionPolicyValue[] | null
}) => {
  return normalizePolicies({
    collections,
    rawPolicies: mergePoliciesFromConfig({
      collections,
      policies,
    }),
  }).map((policy) => ({
    collection: policy.collection,
    strategy: policy.strategy,
    replacementUser: policy.replacementUserId ?? null,
  }))
}


export const AuthSettings: GlobalConfig = {
  slug: 'auth-settings',
  label: authLocales.labelAuthSetting,
  admin: {
    hidden: ({ user }) => !getRoleChecks().isAdmin(user),
  },
  access: {
    read: onlyAdmin,
    update: ({ req }) => Boolean(onlyAdmin({ req })),
  },
  hooks: {
    afterRead: [
      ({ doc, req }) => {
        if (!doc) return doc
        const memberTwoFactorMode =
          doc.memberTwoFactorMode || resolveMemberTwoFactorMode(doc as any)
        const nextDoc = {
          ...doc,
          memberTwoFactorMode,
        }
        if (!req?.payload?.config?.collections) {
          return nextDoc
        }

        return {
          ...nextDoc,
          userDeletionHandling: {
            ...doc.userDeletionHandling,
            policies: resolvePoliciesFromConfig({
              collections: req.payload.config.collections,
              policies: doc.userDeletionHandling?.policies,
            }),
          },
        }
      },
    ],
    beforeChange: [
      ({ data, req }) => {
        if (!data) return data

        return {
          ...data,
          userDeletionHandling: {
            ...data.userDeletionHandling,
            policies: resolvePoliciesFromConfig({
              collections: req.payload.config.collections,
              policies: data.userDeletionHandling?.policies,
            }),
          },
        }
      },
    ],
    afterChange: [
      async ({ previousDoc, doc, req }) => {
        const previousMemberMode = resolveMemberTwoFactorMode(previousDoc as any)
        const nextMemberMode = resolveMemberTwoFactorMode(doc as any)
        if (previousMemberMode !== 'disabled' && nextMemberMode === 'disabled') {
          await clearTwoFactorEnrollments({
            payload: req.payload,
            scope: 'non-staff',
          })
        }

        return doc
      },
    ],
  },
  fields: [
    {
      name: 'enableRegistration',
      type: 'checkbox',
      label: authLocales.labelEnableRegistration,
      defaultValue: false,
      admin: {
        description: authLocales.descriptionEnableRegistration,
      },
    },
    {
      name: 'enableMagicLink',
      type: 'checkbox',
      label: authLocales.labelEnableMagicLink,
      defaultValue: false,
      admin: {
        description: authLocales.descriptionEnableMagicLink,
      },
    },
    {
      name: 'enableMagicLinkSignUp',
      type: 'checkbox',
      label: authLocales.labelEnableMagicLinkSignUp,
      defaultValue: false,
      admin: {
        description: authLocales.descriptionEnableMagicLinkSignUp,
        condition: (_, siblingData) => Boolean(siblingData?.enableMagicLink),
      },
    },
    {
      name: 'enablePhoneNumberAuth',
      type: 'checkbox',
      label: authLocales.labelEnablePhoneNumberAuth,
      defaultValue: false,
      admin: {
        description: authLocales.descriptionEnablePhoneNumberAuth,
      },
    },
    {
      name: 'requireEmailVerification',
      label: authLocales.labelRequireEmailVerification,
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description: authLocales.descriptionRequireEmailVerification,
      },
    },
    {
      name: 'requireUserApproval',
      label: authLocales.labelRequireUserApproval,
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description: authLocales.descriptionRequireUserApproval,
      },
    },
    {
      name: 'memberTwoFactorMode',
      label: authLocales.labelMemberTwoFactorMode,
      type: 'select',
      defaultValue: 'disabled',
      options: [
        {
          label: authLocales.optionMemberTwoFactorDisabled,
          value: 'disabled',
        },
        {
          label: authLocales.optionMemberTwoFactorOptional,
          value: 'optional',
        },
        {
          label: authLocales.optionMemberTwoFactorRequired,
          value: 'required',
        },
      ],
      admin: {
        description: authLocales.descriptionMemberTwoFactorMode,
      },
    },
    {
      name: 'forceAdminPanelTwoFactor',
      label: authLocales.labelForceAdminPanelTwoFactor,
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description: authLocales.descriptionForceAdminPanelTwoFactor,
      },
    },
    {
      name: 'googleOAuthCredentials',
      type: 'group',
      required: false,
      label: authLocales.labelGoogleOAuthCredentials,
      fields: [
        {
          name: 'clientId',
          type: 'text',
          required: false,
          maxLength: 200,
        },
        {
          name: 'secretId',
          type: 'text',
          required: false,
          maxLength: 200,
          access: { read: ({ req }) => Boolean(onlyAdmin({ req })) },
        },
      ],
    },
    {
      name: 'githubOAuthCredentials',
      type: 'group',
      required: false,
      label: authLocales.labelGithubOAuthCredentials,
      fields: [
        {
          name: 'clientId',
          type: 'text',
          required: false,
          maxLength: 200,
        },
        {
          name: 'secretId',
          type: 'text',
          required: false,
          maxLength: 200,
          access: { read: ({ req }) => Boolean(onlyAdmin({ req })) },
        },
      ],
    },
    {
      name: 'twitterOAuthCredentials',
      type: 'group',
      required: false,
      label: authLocales.labelTwitterOAuthCredentials,
      fields: [
        {
          name: 'clientId',
          type: 'text',
          required: false,
          maxLength: 200,
        },
        {
          name: 'secretId',
          type: 'text',
          required: false,
          maxLength: 200,
          access: { read: ({ req }) => Boolean(onlyAdmin({ req })) },
        },
      ],
    },
    {
      name: 'linkedinOAuthCredentials',
      type: 'group',
      required: false,
      label: authLocales.labelLinkedinOAuthCredentials,
      fields: [
        {
          name: 'clientId',
          type: 'text',
          required: false,
          maxLength: 200,
        },
        {
          name: 'secretId',
          type: 'text',
          required: false,
          maxLength: 200,
          access: { read: ({ req }) => Boolean(onlyAdmin({ req })) },
        },
      ],
    },
    {
      name: 'userDeletionHandling',
      type: 'group',
      label: authLocales.labelUserDeletionHandling,
      admin: {
        description: authLocales.descriptionUserDeletionHandling,
      },
      fields: [
        {
          name: 'anonymousUser',
          type: 'relationship',
          relationTo: 'users',
          required: false,
          label: authLocales.labelAnonymousUser,
          admin: {
            description: authLocales.descriptionAnonymousUser,
          },
        },
        {
          name: 'policies',
          type: 'array',
          label: authLocales.labelCollectionPolicies,
          defaultValue: [],
          admin: {
            description: authLocales.descriptionCollectionPolicies,
          },
          fields: [
            {
              name: 'collection',
              type: 'text',
              required: true,
              label: authLocales.labelCollection,
              admin: {
                readOnly: true,
                description: authLocales.descriptionCollection,
              },
            },
            {
              name: 'strategy',
              type: 'select',
              required: true,
              label: authLocales.labelStrategy,
              options: [
                { label: authLocales.optionStrategyDelete, value: 'delete' },
                { label: authLocales.optionStrategyKeep, value: 'keep' },
                { label: authLocales.optionStrategyAnonymize, value: 'anonymize' },
                { label: authLocales.optionStrategyReassign, value: 'reassign' },
              ],
              admin: {
                description: authLocales.descriptionStrategy,
              },
            },
            {
              name: 'replacementUser',
              type: 'relationship',
              relationTo: 'users',
              required: false,
              label: authLocales.labelReplacementUser,
              admin: {
                condition: (_, siblingData) => siblingData?.strategy === 'reassign',
                description: authLocales.descriptionReplacementUser,
              },
            },
          ],
        },
      ],
    },
  ],
}
