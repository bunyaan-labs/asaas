import type { Block } from 'payload'

import {
  FixedToolbarFeature,
  HeadingFeature,
  InlineToolbarFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical'
import { defaultLexical } from '@/payload-config/plugins/defaultLexical'
import { formLocales } from './config.locales'

export const FormBlock: Block = {
  slug: 'formBlock',
  interfaceName: 'FormBlock',
  imageURL: 'https://cloud.bunyaan.co.uk/form-block.png',
  admin: {
    group: 'Forms',
  },
  fields: [
    {
      name: 'form',
      type: 'relationship',
      relationTo: 'forms',
      required: true,
    },
    {
      name: 'enableIntro',
      type: 'checkbox',
      label: 'Enable Intro Content',
    },
    {
      name: 'introContent',
      type: 'richText',
      admin: {
        condition: (_, { enableIntro }) => Boolean(enableIntro),
      },
      label: formLocales.labelIntroContent,
      localized: true,
    },
  ],
  graphQL: {
    singularName: 'FormBlock',
  },
  labels: {
    plural: formLocales.pluralFormBlocks,
    singular: formLocales.singularFormBlock,
  },
}
