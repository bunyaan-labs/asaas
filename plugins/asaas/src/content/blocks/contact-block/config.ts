import type { Block } from 'payload'
import { contactblockLocales } from './config.locales'

export const ContactBlock: Block = {
  slug: 'contactBlock',
  imageURL: '/admin/thumbnails/contact-block.png',
  labels: {
    singular: contactblockLocales.singularContactSection,
    plural: contactblockLocales.pluralContactSections,
  },
  interfaceName: 'ContactBlockProps',
  admin: {
    group: 'Support',
  },
  fields: [
    {
      name: 'alternateBgColor',
      type: 'checkbox',
      label: contactblockLocales.labelAlternateBgColor,
      defaultValue: false,
    },
    {
      name: 'title',
      type: 'text',
      localized: true,
      label: contactblockLocales.labelTitle,
      defaultValue: 'Contact Us',
      admin: { width: '50%' },
    },
    {
      name: 'message',
      type: 'textarea',
      label: contactblockLocales.labelMessage,
      localized: true,
    },
    {
      name: 'allowAttachments',
      type: 'checkbox',
      label: contactblockLocales.labelAllowAttachments,
      defaultValue: true,
    },
    {
      name: 'showContactInfo',
      type: 'checkbox',
      label: contactblockLocales.labelShowContactInfo,
      defaultValue: true,
    },
  ],
}
