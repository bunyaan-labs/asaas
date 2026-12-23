import { link } from '@/core'
import type { Block, Field } from 'payload'
import { editableImageField } from '@bunyaan/payload-frontend-editor'
import { canAccessAdmin } from '@/auth/roleChecks'
import { getRoleOptions, type RoleOption } from '@/auth/roles'
import { registerLocales } from './config.locales'

export const Register: Block = {
  slug: 'register',
  imageURL: '/admin/thumbnails/register-block.png',
  interfaceName: 'RegisterBlockProps',
  labels: {
    singular: registerLocales.singularRegister,
    plural: registerLocales.pluralRegisters,
  },
  admin: {
    group: 'Auth & Accounts',
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      localized: true,
      label: registerLocales.labelTitle,
      defaultValue: ({ locale }: any) =>
        locale === 'ar' ? 'سجل للحصول على حساب جديد' : 'Register for an Account',
    },
    {
      name: 'description',
      type: 'textarea',
      localized: true,
      label: registerLocales.labelDescription,
      defaultValue: ({ locale }: any) =>
        locale === 'ar'
          ? 'أدخل تفاصيلك لإنشاء حساب جديد'
          : 'Enter your details to create a new account.',
    },
    editableImageField({
      relationTo: 'page-media',
      overrides: {
        name: 'backgroundImage',
        label: registerLocales.labelBackgroundImage,
      },
    }) as Field,
    {
      name: 'submitButton',
      type: 'text',
      localized: true,
      label: registerLocales.labelSubmitButton,
      defaultValue: ({ locale }: any) => (locale === 'ar' ? 'سجل' : 'Register'),
    },
    {
      name: 'agreementLabel',
      type: 'text',
      localized: true,
      label: registerLocales.labelAgreementLabel,
      defaultValue: ({ locale }: any) =>
        locale === 'ar'
          ? 'I agreed with terms and conditions'
          : 'I agreed with terms and conditions',
    },
    link({
      disableLabel: true,
      appearances: false,
      overrides: {
        required: false,
        name: 'termsLink',
        label: registerLocales.labelTermsLink,
      },
    }),
    {
      name: 'assignedRole',
      type: 'select',
      required: false,
      label: registerLocales.labelAssignedRole,
      options: getRoleOptions(),
      admin: {
        description: registerLocales.descriptionAssignedRole,
      },
      access: {
        read: ({ req }) => Boolean(req.user && canAccessAdmin(req.user)),
        create: ({ req }) => Boolean(req.user && canAccessAdmin(req.user)),
        update: ({ req }) => Boolean(req.user && canAccessAdmin(req.user)),
      },
    },
    {
      name: 'assignedRoleSecurity',
      type: 'ui',
      admin: {
        components: {
          Field: '@bunyaan/asaas/admin/RegisterRoleSecurityField#RegisterRoleSecurityField',
        },
      },
    },
    {
      name: 'assignedRoleConfirmed',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        hidden: true,
      },
      access: {
        read: ({ req }) => Boolean(req.user && canAccessAdmin(req.user)),
        create: ({ req }) => Boolean(req.user && canAccessAdmin(req.user)),
        update: ({ req }) => Boolean(req.user && canAccessAdmin(req.user)),
      },
    },
    {
      name: 'assignedRoleConfirmationToken',
      type: 'text',
      admin: {
        hidden: true,
      },
      access: {
        read: ({ req }) => Boolean(req.user && canAccessAdmin(req.user)),
        create: ({ req }) => Boolean(req.user && canAccessAdmin(req.user)),
        update: ({ req }) => Boolean(req.user && canAccessAdmin(req.user)),
      },
    },
  ],
}

/**
 * Updates the `assignedRole` select field options on any `register` block in place
 * so custom roles registered via `asaasPlugin({ auth: { roles } })` appear in Payload Admin.
 */
export function syncRegisterBlockRoleOptions(
  blocks: Block[] | undefined,
  roleOptions: RoleOption[] = getRoleOptions(),
): void {
  if (!Array.isArray(blocks)) return
  for (const block of blocks) {
    if (!block || typeof block !== 'object') continue
    if (block.slug === 'register' && Array.isArray(block.fields)) {
      const assignedRoleField = block.fields.find(
        (f) => typeof f === 'object' && f !== null && 'name' in f && f.name === 'assignedRole',
      )
      if (assignedRoleField && assignedRoleField.type === 'select') {
        assignedRoleField.options = roleOptions
      }
    }
  }
}
