import { defaultLexical } from '@/payload-config/plugins/defaultLexical'
import { sanitizeInput } from '@/core'
import type { Block } from 'payload'
import { richtextblockLocales } from './config.locales'

export const RichTextEditor: Block = {
  slug: 'richTextEditor',
  interfaceName: 'RichTextEditorBlock',
  imageURL: 'https://cloud.bunyaan.co.uk/rich-text-editor.png',
  admin: {
    group: 'Content & Layout',
  },
  fields: [
    {
      name: 'title',
      label: richtextblockLocales.labelTitle,
      type: 'text',
      maxLength: 128,
      hooks: {
        beforeChange: [({ value }) => sanitizeInput(value)],
      },
      required: false,
    },
    {
      name: 'subtitle',
      label: richtextblockLocales.labelSubtitle,
      type: 'text',
      maxLength: 256,
      hooks: {
        beforeChange: [({ value }) => sanitizeInput(value)],
      },
      required: false,
    },
    {
      name: 'content',
      label: richtextblockLocales.labelContent,
      type: 'richText',
      required: true,
      editor: defaultLexical,
    },
  ],
}
