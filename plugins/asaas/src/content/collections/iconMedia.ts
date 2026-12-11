import type { CollectionConfig, Field } from 'payload'
import path from 'path'
import { fileURLToPath } from 'url'
import { anyone } from '@/core'
import { iconMediaLocales } from '../locale'
import { formatMediaUrl } from '@/core'
import { adminOrEditor } from '@/core'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

import { validateTextLength } from '@/core'

export const iconMediaFields: Field[] = [
  {
    name: 'alt',
    type: 'text',
    maxLength: 255,
    validate: validateTextLength(255, 0, 'Alt Text'),
    label: iconMediaLocales.labelAlt,
    defaultValue: 'icon',
  },
  {
    name: 'caption',
    type: 'text',
    maxLength: 500,
    validate: validateTextLength(500, 0, 'Caption'),
    label: iconMediaLocales.labelCaption,
    defaultValue: 'icon',
  },
]

export const IconMedia: CollectionConfig = {
  slug: 'icon-media',
  labels: {
    singular: iconMediaLocales.singularIconMedia,
    plural: iconMediaLocales.pluralIconMedia,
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
    defaultColumns: ['filename', 'mimeType', 'alt', 'caption', 'filesize'],
  },
  fields: [
    ...iconMediaFields,
    // ==========================================
    // DEVELOPER: Add your custom fields below
    // ==========================================
  ],
  upload: {
    staticDir: path.resolve(dirname, '../../public/media'),
    adminThumbnail: 'thumbnail',
    focalPoint: true,
    allowRestrictedFileTypes: true,
    mimeTypes: [
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif',
      'image/tiff',
      'image/svg+xml',
    ],
  },
}
