import { anyone } from '@/core'
import { onlyAdmin } from '@/core'
import { adminOrEditor } from '@/core'
import { authenticated } from '@/core'
import { notifyContactSubmitted } from '../../export/notifications'
import { sanitizeInput } from '@/core'
import {
  verifyRecaptcha,
  isRecaptchaConfigured,
} from '@/essentials/services/verifyRecaptcha.service'
import type { CollectionConfig, Field } from 'payload'
import { contactsLocales } from './contacts.locales'
import { categoryField } from '@bunyaan/payload-categorization'
import { validateEmail, validateTextLength } from '@/core'
import { relationalMediaPreviewField } from '../../export/fields/relationalMediaPreview.field'

export const contactsFields: Field[] = [
  {
    name: 'name',
    type: 'text',
    maxLength: 128,
    validate: validateTextLength(128, 1, 'Contact Name'),
    hooks: {
      beforeChange: [({ value }) => sanitizeInput(value)],
    },
    required: true,
    label: contactsLocales.labelName,
    admin: {
      readOnly: true,
    },
  },
  {
    name: 'email',
    type: 'email',
    required: true,
    validate: validateEmail('Contact Email'),
    label: contactsLocales.labelEmail,
    index: true,
    admin: {
      readOnly: true,
    },
  },
  {
    name: 'attachments',
    type: 'array',
    maxRows: 1,
    fields: [
      {
        name: 'attachment',
        type: 'upload',
        relationTo: 'contact-media',
        required: false,
      },
    ],
    admin: {
      readOnly: true,
    },
    access: {
      create: ({ req }) => Boolean(authenticated({ req })),
      read: ({ req }) => Boolean(adminOrEditor({ req })),
      update: ({ req }) => Boolean(adminOrEditor({ req })),
    },
  },
  relationalMediaPreviewField({
    name: 'attachmentsPreview',
    relationTo: 'contact-media',
    targetField: 'attachments',
    relationField: 'attachment',
  }),
  {
    name: 'subject',
    type: 'textarea',
    maxLength: 256,
    hooks: {
      beforeChange: [({ value }) => sanitizeInput(value)],
    },
    admin: {
      readOnly: true,
      description: 'The topic or reason for contact',
    },
    required: false,
    label: contactsLocales.labelSubject,
    localized: true,
  },
  {
    name: 'message',
    type: 'textarea',
    maxLength: 2048,
    hooks: {
      beforeChange: [({ value }) => sanitizeInput(value)],
    },
    admin: {
      readOnly: true,
    },
    required: true,
    label: contactsLocales.labelMessage,
  },
  {
    name: 'submittedAt',
    type: 'date',
    label: contactsLocales.labelSubmittedAt,
    admin: {
      readOnly: true,
      date: {
        pickerAppearance: 'dayAndTime',
      },
    },
    defaultValue: () => new Date(),
  },
  {
    type: 'row',
    fields: [
      {
        name: 'reply',
        type: 'textarea',
        maxLength: 5000,
        validate: validateTextLength(5000, 0, 'Reply Message'),
        hooks: {
          beforeChange: [({ value }) => sanitizeInput(value)],
        },
        label: contactsLocales.labelReply,
        required: false,
        admin: {
          width: '60%',
        },
      },

      {
        name: 'sendReplyButton',
        type: 'ui',
        admin: {
          components: {
            Field: '@/content/admin/reply-button/SendReplyButton.tsx',
          },
          width: '15%',
        },
      },
      {
        name: 'replySent',
        type: 'checkbox',
        label: contactsLocales.labelReplySent,
        required: false,
        admin: {
          readOnly: true,
          width: '10%',
          position: 'sidebar',
        },
      },
      {
        name: 'replySentDate',
        type: 'date',
        label: contactsLocales.labelReplySentDate,
        required: false,
        admin: {
          readOnly: true,
          width: '20%',
          position: 'sidebar',
        },
      },
    ],
  },
  categoryField({
    rootSlug: 'contacts',
    name: 'categories',
    hasMany: true,
    label: { en: 'Inquiry / Contact Categories', ar: 'تصنيفات الاستفسارات' },
    admin: {
      position: 'sidebar',
    },
  }),
]

export const Contacts: CollectionConfig = {
  slug: 'contacts',
  labels: {
    singular: contactsLocales.singularContact,
    plural: contactsLocales.pluralContacts,
  },
  trash: true,
  admin: {
    useAsTitle: 'email',
    defaultColumns: ['name', 'email', 'subject', 'createdAt', 'replySent', 'replySentDate'],
    group: contactsLocales.groupForms,
  },
  access: {
    create: anyone,
    read: adminOrEditor,
    update: adminOrEditor,
    delete: onlyAdmin,
  },
  custom: {
    recaptcha: [
      {
        action: 'submit',
      },
    ],
  },
  fields: [
    ...contactsFields,
    // ==========================================
    // DEVELOPER: Add your custom fields below
    // ==========================================
  ],
  hooks: {
    beforeValidate: [
      async ({ data, req }) => {
        // Only verify on create
        if (req.method === 'POST') {
          // Check if reCAPTCHA is configured in settings
          const isConfigured = await isRecaptchaConfigured()

          if (isConfigured) {
            const token = req.headers.get('x-recaptcha-token')
            if (!token) {
              console.warn('reCAPTCHA token is missing during contact creation. Proceeding anyway.')
            }

            const isValid = await verifyRecaptcha(token, 'submit')
            if (!isValid) {
              console.warn('reCAPTCHA verification failed. Proceeding anyway.')
            }
          } else {
            console.warn('reCAPTCHA is not configured. Skipping server-side verification.')
          }
        }
        return data
      },
    ],
    beforeChange: [
      ({ data }) => {
        return {
          ...data,
          submittedAt: data.submittedAt || new Date(),
        }
      },
    ],
    afterChange: [
      async ({ doc, req, operation }) => {
        if (operation === 'create') {
          try {
            await notifyContactSubmitted({
              payload: req.payload,
              contactId: String(doc.id),
              name: doc.name,
              email: doc.email,
              phone: (doc as any).phone || (doc as any).phoneNumber || null,
              subject: doc.subject || null,
              message: doc.message,
              submittedAt: doc.submittedAt || (doc as any).createdAt,
              locale: req.locale || 'en',
            })
          } catch (err) {
            req.payload?.logger?.error?.({
              msg: 'Failed to dispatch contact submitted notification:',
              err,
            })
          }
        }
        return doc
      },
    ],
  },
  endpoints: [
    {
      path: '/:id/attach-file',
      method: 'post',
      handler: async (req) => {
        try {
          if (!onlyAdmin({ req })) {
            return Response.json(
              { error: 'Forbidden. Admin privileges required.' },
              { status: 403 },
            )
          }

          const id = req.routeParams?.['id'] as string
          const { mediaId } = (await req.json!()) as { mediaId: string }

          if (!id || !mediaId) {
            return Response.json({ error: 'Missing required parameters' }, { status: 400 })
          }

          // Update the contact with the new attachment
          const updatedContact = await req.payload.update({
            collection: 'contacts',
            id,
            data: {
              attachments: [
                {
                  attachment: mediaId,
                },
              ],
            },
            overrideAccess: true,
          })

          return Response.json({ success: true, doc: updatedContact })
        } catch (error: any) {
          req.payload.logger.error({ msg: 'Error in attach-file endpoint:', error })
          return Response.json(
            { error: error.message || 'Failed to update contact' },
            { status: 500 },
          )
        }
      },
    },
  ],
}
