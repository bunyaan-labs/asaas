import type { CollectionConfig, Field } from 'payload'
import {
  FixedToolbarFeature,
  InlineToolbarFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical'
import path from 'path'
import { fileURLToPath } from 'url'
import { anyone } from '@/core'
import { pageMediaLocales } from '../locale'
import { formatMediaUrl } from '@/core'
import { adminOrEditor } from '@/core'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

import { validateTextLength } from '@/core'
import { withMediaPreview } from '../../admin/components/media-preview/withMediaPreview'

export const pageMediaFields: Field[] = [
  {
    name: 'alt',
    type: 'text',
    maxLength: 255,
    validate: validateTextLength(255, 0, 'Alt Text'),
    label: pageMediaLocales.labelAlt,
    defaultValue: 'image with text',
  },
  {
    name: 'caption',
    type: 'richText',
    label: pageMediaLocales.labelCaption,
    editor: lexicalEditor({
      features: ({ rootFeatures }) => {
        return [...rootFeatures, FixedToolbarFeature(), InlineToolbarFeature()]
      },
    }),
  },
]

export const PageMedia: CollectionConfig = withMediaPreview({
  slug: 'page-media',
  labels: {
    singular: pageMediaLocales.singularPageMedia,
    plural: pageMediaLocales.pluralPageMedia,
  },
  folders: true,
  access: {
    create: adminOrEditor,
    delete: adminOrEditor,
    read: anyone,
    update: adminOrEditor,
  },
  hooks: {
    beforeChange: [
      ({ data }) => {
        if (!data.alt) {
          data.alt = data.filename
        }
        return data
      },
    ],
    afterRead: [formatMediaUrl],
  },
  admin: {
    useAsTitle: 'filename',
    group: false,
    defaultColumns: ['filename', 'mediaPreview', 'mimeType', 'alt', 'caption', 'filesize'],
  },
  fields: [
    ...pageMediaFields,
    // ==========================================
    // DEVELOPER: Add your custom fields below
    // ==========================================
  ],
  upload: {
    // Upload to the public/media directory in Next.js making them publicly accessible even outside of Payload
    staticDir: path.resolve(dirname, '../../public/media'),
    adminThumbnail: 'thumbnail',
    focalPoint: true,
  },
})
