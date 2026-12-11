import type { CollectionConfig, Field, FieldAccess } from 'payload'
import {
  authenticated,
  ownerOrAdmin,
  validateTextLength,
  validateDate,
  telephoneField,
} from '@/core'
import { getRoleChecks } from '@/auth/roleChecks'
import { profilesLocales } from './profiles.locales'

const ownerOrAdminFieldAccess: FieldAccess = ({ req, doc }) => {
  if (!req.user) return false
  if (getRoleChecks().isAdmin(req.user) || getRoleChecks().isEditor(req.user)) return true
  const docUserId = typeof doc?.user === 'object' ? doc?.user?.id : doc?.user
  return Boolean(req.user.id && docUserId && String(req.user.id) === String(docUserId))
}

export const profileFields: Field[] = [
  {
    name: 'user',
    type: 'relationship',
    relationTo: 'users',
    required: true,
    unique: true,
    admin: {
      position: 'sidebar',
    },
  },
  {
    name: 'displayName',
    type: 'text',
    maxLength: 100,
    validate: validateTextLength(100, 0, 'Display Name'),
    label: profilesLocales.labelDisplayName,
  },
  {
    name: 'fullName',
    type: 'text',
    maxLength: 150,
    validate: validateTextLength(150, 0, 'Full Name'),
    label: profilesLocales.labelFullName,
  },
  {
    name: 'avatar',
    type: 'upload',
    relationTo: 'profile-media',
    label: profilesLocales.labelAvatar,
  },
  {
    name: 'bio',
    type: 'textarea',
    maxLength: 2000,
    validate: validateTextLength(2000, 0, 'Bio'),
    label: profilesLocales.labelBio,
  },
  {
    name: 'country',
    type: 'text',
    maxLength: 100,
    validate: validateTextLength(100, 0, 'Country'),
    label: profilesLocales.labelCountry,
  },
  {
    name: 'city',
    type: 'text',
    maxLength: 100,
    validate: validateTextLength(100, 0, 'City'),
    label: profilesLocales.labelCity,
  },
  ...telephoneField({
    name: 'phone',
    access: {
      read: ownerOrAdminFieldAccess,
    },
    label: profilesLocales.labelPhone,
  }),
  {
    name: 'gender',
    type: 'select',
    access: {
      read: ownerOrAdminFieldAccess,
    },
    label: profilesLocales.labelGender,
    options: [
      { label: profilesLocales.labelMale, value: 'male' },
      { label: profilesLocales.labelFemale, value: 'female' },
      { label: profilesLocales.labelNonBinary, value: 'non-binary' },
      {
        label: profilesLocales.labelPreferNotToSay,
        value: 'prefer-not-to-say',
      },
    ],
  },
  {
    name: 'dateOfBirth',
    type: 'date',
    validate: validateDate(1900, 2030, 'Date of Birth'),
    access: {
      read: ownerOrAdminFieldAccess,
    },
    admin: {
      date: {
        pickerAppearance: 'dayOnly',
      },
    },
    label: profilesLocales.labelDateOfBirth,
  },
  {
    name: 'occupation',
    type: 'text',
    maxLength: 100,
    validate: validateTextLength(100, 0, 'Occupation'),
    access: {
      read: ownerOrAdminFieldAccess,
    },
    label: profilesLocales.labelOccupation,
  },
]

export const Profiles: CollectionConfig = {
  slug: 'profiles',
  labels: {
    singular: profilesLocales.singularProfile,
    plural: profilesLocales.pluralProfiles,
  },
  access: {
    admin: ({ req }) => getRoleChecks().isAdmin(req.user),
    create: authenticated,
    delete: ownerOrAdmin,
    read: () => true,
    update: ownerOrAdmin,
  },
  admin: {
    useAsTitle: 'displayName',
    defaultColumns: ['displayName', 'fullName', 'country', 'city', 'updatedAt'],
    group: profilesLocales.groupAccounts,
  },
  fields: [
    ...profileFields,
    // ==========================================
    // DEVELOPER: Add your custom fields below
    // ==========================================
  ],
  hooks: {
    beforeChange: [
      async ({ data, operation, originalDoc, req }) => {
        if (!data) {
          return data
        }

        const isAdmin = getRoleChecks().isAdmin(req.user)
        const currentUserId = req.user?.id

        if (!isAdmin && currentUserId) {
          data.user = currentUserId
        }

        const targetUser =
          typeof data.user === 'string'
            ? data.user
            : typeof data.user === 'object' && data.user?.id
              ? data.user.id
              : currentUserId

        if (!targetUser) {
          throw new Error('A profile must be linked to a user.')
        }

        const existingProfiles = await req.payload.find({
          collection: 'profiles',
          depth: 0,
          limit: 2,
          overrideAccess: true,
          pagination: false,
          where: {
            user: {
              equals: targetUser,
            },
          },
        })

        const duplicate = existingProfiles.docs.find((doc) => doc.id !== originalDoc?.id)

        if (operation === 'create' && existingProfiles.docs.length > 0) {
          throw new Error('A profile already exists for this user.')
        }

        if (duplicate) {
          throw new Error('A profile already exists for this user.')
        }

        return data
      },
    ],
    afterChange: [
      async ({ doc, req }) => {
        const userId =
          typeof doc.user === 'string' ? doc.user : typeof doc.user === 'object' ? doc.user?.id : ''

        if (userId && (doc.fullName || doc.displayName)) {
          await req.payload.update({
            collection: 'users',
            id: userId,
            data: {
              name: doc.fullName || doc.displayName,
            },
            overrideAccess: true,
          })
        }

        return doc
      },
    ],
  },
  timestamps: true,
}
