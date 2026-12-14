import type { Block } from 'payload'
import { singleServiceLocales } from './config.locales'

export const SingleServiceBlockConfig: Block = {
  slug: 'singleService',
  imageURL: 'https://cloud.bunyaan.co.uk/single-service.png',
  labels: {
    singular: singleServiceLocales.singular,
    plural: singleServiceLocales.plural,
  },
  interfaceName: 'SingleServiceBlockProps',
  admin: {
    group: 'Reservations',
  },
  fields: [
    {
      name: 'service',
      type: 'relationship',
      relationTo: 'services',
      label: singleServiceLocales.labelService,
    },
    {
      name: 'showReviews',
      type: 'checkbox',
      defaultValue: true,
      label: singleServiceLocales.labelShowReviews,
    },
    {
      name: 'allowResourceSelection',
      type: 'checkbox',
      defaultValue: true,
      label: singleServiceLocales.labelAllowResourceSelection,
      admin: {
        description: singleServiceLocales.descriptionAllowResourceSelection,
      },
    },
  ],
}

export const SingleService = SingleServiceBlockConfig
