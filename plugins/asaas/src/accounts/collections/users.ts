import type { CollectionConfig, Field } from 'payload'
import { Roles, getDefaultRegistrationRole, getRoleOptions } from '../../auth/roles'
import { sendEmailForAdmins } from '@/notifications/services/sendEmailForAdmins.service'
import { sendNotification } from '@/notifications/services/sendNotification.service'
import { generateForgotPasswordEmail } from '@/notifications/emails/generateForgotPasswordEmail'
import { betterAuthStrategy } from '@delmaredigital/payload-better-auth'
import { getRoleChecks, canAccessAdmin } from '../../auth/roleChecks'
import { usersLocales } from './users.locales'
import { categoryField } from '@bunyaan/payload-categorization'

import { validateTextLength } from '@/core'
import { validateUsernameHook, validateUsernameField } from '../utils/forbiddenUsernames'

export const userFields: Field[] = [
  {
    name: 'username',
    type: 'text',
    unique: true,
    index: true,
    maxLength: 50,
    label: { en: 'Username', ar: 'اسم المستخدم' },
    admin: {
      description: {
        en: 'Unique handle for the user account',
        ar: 'معرف فريد لحساب المستخدم',
      },
    },
    validate: validateUsernameField,
  },
  {
    name: 'name',
    type: 'text',
    maxLength: 100,
    validate: validateTextLength(100, 0, 'User Name'),
    label: usersLocales.labelName,
  },
  {
    name: 'role',
    type: 'select',
    required: true,
    defaultValue: () => getDefaultRegistrationRole(),
    label: usersLocales.labelRole,
    options: getRoleOptions(),
    admin: {
      position: 'sidebar',
    },
    access: {
      create: ({ req }) => getRoleChecks().isAdmin(req.user),
      read: ({ req }) => getRoleChecks().isAdmin(req.user),
      update: ({ req }) => getRoleChecks().isAdmin(req.user),
    },
  },
  {
    name: 'approveStatus',
    type: 'radio',
    options: [
      { label: usersLocales.labelApproved, value: 'approved' },
      { label: usersLocales.labelRejected, value: 'rejected' },
      { label: usersLocales.labelPending, value: 'pending' },
    ],
    defaultValue: 'pending',
    label: usersLocales.labelApproveStatus,
    admin: {
      position: 'sidebar',
      description: usersLocales.descriptionIndicatesWhetherTh,
    },
    access: {
      create: ({ req }) => getRoleChecks().isAdmin(req.user),
      read: ({ req }) => getRoleChecks().isAdmin(req.user),
      update: ({ req }) => getRoleChecks().isAdmin(req.user),
    },
  },
  {
    name: 'agreed',
    type: 'checkbox',
    required: true,
    defaultValue: false,
    label: usersLocales.labelAgreed,
    admin: {
      position: 'sidebar',
      readOnly: true,
    },
    access: {
      create: () => true,
      read: ({ req }) => getRoleChecks().isAdmin(req.user),
      update: ({ req }) => getRoleChecks().isAdmin(req.user),
    },
  },
  {
    name: 'phoneNumber',
    type: 'text',
    unique: true,
    index: true,
    label: usersLocales.labelPhoneNumber,
    admin: {
      description: usersLocales.descriptionPhoneNumber,
    },
  },
  {
    name: 'mustResetPassword',
    type: 'checkbox',
    defaultValue: false,
    label: usersLocales.labelMustResetPassword,
    admin: {
      position: 'sidebar',
      description: usersLocales.descriptionMustResetPassword,
    },
    access: {
      create: ({ req }) => getRoleChecks().isAdmin(req.user),
      read: () => true,
      update: ({ req }) => getRoleChecks().isAdmin(req.user),
    },
  },
  {
    name: 'resetPasswordAction',
    type: 'ui',
    admin: {
      position: 'sidebar',
      components: {
        Field: '@bunyaan/asaas/admin/ResetPasswordButton#ResetPasswordButton',
      },
    },
  },
  {
    name: 'twoFactorEnabled',
    type: 'checkbox',
    defaultValue: false,
    label: usersLocales.labelTwoFactorEnabled,
    admin: {
      position: 'sidebar',
      readOnly: true,
      description: usersLocales.descriptionTwoFactorEnabled,
    },
    access: {
      create: ({ req }) => getRoleChecks().isAdmin(req.user),
      read: ({ req, doc }) => {
        if (!req.user) return false
        if (getRoleChecks().isAdmin(req.user) || getRoleChecks().isEditor(req.user)) return true
        return String(req.user.id) === String(doc?.id)
      },
      // Managed exclusively by Better Auth endpoints and server-side reset actions with overrideAccess
      update: () => false,
    },
  },
  {
    name: 'twoFactorManagement',
    type: 'ui',
    admin: {
      position: 'sidebar',
      components: {
        Field: '@bunyaan/asaas/admin/TwoFactorUserField#TwoFactorUserField',
      },
    },
  },
  {
    name: 'resetPasswordToken',
    type: 'text',
    admin: {
      hidden: true,
    },
  },
  {
    name: 'resetPasswordTokenExpires',
    type: 'date',
    admin: {
      hidden: true,
    },
  },
  categoryField({
    rootSlug: 'users',
    name: 'categories',
    hasMany: true,
    label: { en: 'User Segments / Categories', ar: 'شرائح وتصنيفات المستخدمين' },
    admin: {
      position: 'sidebar',
    },
  }),
  {
    name: 'pageTemplate',
    type: 'relationship',
    relationTo: 'page-templates' as any,
    label: {
      en: 'Page Template',
      ar: 'قالب الصفحة',
    },
    admin: {
      position: 'sidebar',
      description: {
        en: 'Select a custom public profile template for this user. If left blank, the default user profile template will be used.',
        ar: 'اختر قالباً مخصصاً للملف الشخصي العام لهذا المستخدم. في حال تركه فارغاً، سيتم استخدام القالب الافتراضي للملفات الشخصية تلقائياً.',
      },
    },
    filterOptions: {
      collectionSlug: {
        in: ['users', 'Users'],
      },
    },
    access: {
      create: ({ req }) => getRoleChecks().isAdmin(req.user),
      read: ({ req }) => getRoleChecks().isAdmin(req.user) || getRoleChecks().isEditor(req.user),
      update: ({ req }) => getRoleChecks().isAdmin(req.user),
    },
  },
]

export const Users: CollectionConfig = {
  slug: 'users',
  labels: {
    singular: usersLocales.singularUser,
    plural: usersLocales.pluralUsers,
  },
  access: {
    admin: ({ req }) => canAccessAdmin(req.user),
    create: ({ req }) => getRoleChecks().isAdmin(req.user),
    read: ({ req }) => {
      if (!req.user) return false
      if (getRoleChecks().isAdmin(req.user) || getRoleChecks().isEditor(req.user)) return true
      return { id: { equals: req.user.id } }
    },
    update: ({ req }) => {
      if (!req.user) return false
      if (getRoleChecks().isAdmin(req.user)) return true
      return { id: { equals: req.user.id } }
    },
    delete: ({ req }) => {
      if (!req.user) return false
      if (getRoleChecks().isAdmin(req.user)) return true
      return { id: { equals: req.user.id } }
    },
  },
  defaultPopulate: {
    id: true,
    name: true,
    username: true,
    email: true,
    role: true,
    pageTemplate: true,
  } as any,
  admin: {
    defaultColumns: ['name', 'username', 'email', 'phoneNumber', 'role', 'approveStatus', 'mustResetPassword', 'updatedAt'],
    listSearchableFields: ['name', 'username', 'email', 'phoneNumber'],
    useAsTitle: 'name',
    group: usersLocales.groupAccounts,
  },
  auth: {
    disableLocalStrategy: true,
    strategies: [betterAuthStrategy()],
    forgotPassword: {
      generateEmailHTML: generateForgotPasswordEmail,
      generateEmailSubject: (props: any) => {
        return props?.req?.locale === 'ar' ? 'استعادة كلمة المرور' : 'Password Reset'
      },
    },
  },
  fields: [
    ...userFields,
    // ==========================================
    // DEVELOPER: Add your custom fields below
    // ==========================================
  ],
  hooks: {
    beforeValidate: [
      validateUsernameHook,
      async ({ data, operation }) => {
        if (operation === 'create' && data) {
          if (data.agreed === undefined || data.agreed === false) {
            data.agreed = true
          }
          if (!data.email && data.phoneNumber) {
            const cleanPhone = String(data.phoneNumber).replace(/[^0-9]/g, '')
            if (cleanPhone) {
              data.email = `${cleanPhone}@temp-phone-auth.com`
            }
          }
        }
        return data
      },
    ],
    beforeChange: [
      async ({ data, originalDoc, operation }) => {
        if (operation === 'create') {
          if (!data.role) {
            data.role = getDefaultRegistrationRole()
          }
          if (data.mustResetPassword === undefined) {
            data.mustResetPassword = true
          }
          if (data.approveStatus === undefined || data.approveStatus === null) {
            data.approveStatus = 'approved'
          }
        }
        if (operation === 'update' && originalDoc) {
          if (data.approveStatus === undefined || data.approveStatus === null) {
            data.approveStatus = originalDoc.approveStatus
          }
        }
        return data
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, operation, req }) => {
        if (operation === 'update') {
          if (doc.approveStatus !== previousDoc?.approveStatus) {
            if (doc.approveStatus === 'approved') {
              await sendEmailForAdmins('USER_APPROVED', doc, req.payload)

              if (
                previousDoc?.approveStatus === 'pending' ||
                previousDoc?.approveStatus === 'rejected'
              ) {
                try {
                  const authSettings = await req.payload.findGlobal({
                    slug: 'auth-settings',
                    overrideAccess: true,
                  })

                  if (authSettings?.requireUserApproval) {
                    const channels: ('email' | 'sms')[] = []
                    if (doc.email) channels.push('email')
                    if (doc.phoneNumber) channels.push('sms')
                    if (channels.length > 0) {
                      await sendNotification('USER_APPROVED', channels, {
                        to: doc.email || undefined,
                        phone: doc.phoneNumber || undefined,
                        userId: String(doc.id),
                        data: doc,
                        payload: req.payload,
                        critical: true,
                      })
                    }
                  }
                } catch (error) {
                  req.payload.logger.error(
                    `Failed to send user approval notification for user ${doc.id}: ${error}`,
                  )
                }
              }
            } else if (doc.approveStatus === 'rejected') {
              await sendEmailForAdmins('USER_DISAPPROVED', doc, req.payload)

              // Revoke all existing sessions immediately so this user cannot maintain or establish any session
              try {
                await req.payload.delete({
                  collection: 'sessions' as any,
                  where: {
                    user: { equals: doc.id },
                  },
                  overrideAccess: true,
                })
              } catch (error) {
                req.payload.logger.error(
                  `Failed to revoke sessions for rejected user ${doc.id}: ${error}`,
                )
              }

              if (
                previousDoc?.approveStatus === 'pending' ||
                previousDoc?.approveStatus === 'approved'
              ) {
                try {
                  const authSettings = await req.payload.findGlobal({
                    slug: 'auth-settings',
                    overrideAccess: true,
                  })

                  if (authSettings?.requireUserApproval) {
                    const channels: ('email' | 'sms')[] = []
                    if (doc.email) channels.push('email')
                    if (doc.phoneNumber) channels.push('sms')
                    if (channels.length > 0) {
                      await sendNotification('USER_DISAPPROVED', channels, {
                        to: doc.email || undefined,
                        phone: doc.phoneNumber || undefined,
                        userId: String(doc.id),
                        data: doc,
                        payload: req.payload,
                        critical: true,
                      })
                    }
                  }
                } catch (error) {
                  req.payload.logger.error(
                    `Failed to send user disapproval notification for user ${doc.id}: ${error}`,
                  )
                }
              }
            }
          }
        }
        if (operation === 'create') {
          try {
            await req.payload.create({
              collection: 'profiles',
              data: {
                user: doc.id,
                displayName: doc.name || '',
              },
              overrideAccess: true,
            })
          } catch (error) {
            req.payload.logger.error(`Failed to create profile for user ${doc.id}: ${error}`)
          }
        }
        return doc
      },
    ],
    afterOperation: [
      async ({ operation, result, req }: { operation: string; result: any; req?: any }) => {
        if (operation === 'resetPassword' && result && typeof result === 'object') {
          if (result?.user?.email) {
            try {
              const { notifyPasswordChanged } = await import('../../export/notifications')
              await notifyPasswordChanged({
                payload: req?.payload,
                userId: String(result.user.id),
                userName: result.user.name || null,
                userEmail: result.user.email,
                changedAt: new Date(),
              })
            } catch {
              await sendNotification('PASSWORD-RESET-SUCCESS', ['email'], {
                to: result?.user?.email,
                userId: result?.user?.id ? String(result.user.id) : undefined,
                data: result?.user,
                payload: req?.payload,
                critical: true,
              }).catch(() => {})
            }
          }
        }
        if (operation === 'create') {
          if (result?.email) {
            await sendNotification('WELCOME_USER', ['email'], {
              to: result.email,
              userId: result?.id ? String(result.id) : undefined,
              data: result,
              payload: req?.payload,
            })
          }
          await sendEmailForAdmins('USER_CREATED', result, req?.payload)
        }
        return result
      },
    ],
    afterDelete: [
      async ({ doc, req }) => {
        await sendEmailForAdmins('USER_DELETED', doc, req?.payload)
        return doc
      },
    ],
  },
  timestamps: true,
}
