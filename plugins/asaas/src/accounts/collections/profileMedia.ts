import { CollectionConfig, APIError, Field } from 'payload'
import {
  FixedToolbarFeature,
  InlineToolbarFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical'
import path from 'path'
import { fileURLToPath } from 'url'
import { anyone } from '@/core'
import { authenticated } from '@/core'
import { profileMediaLocales } from '../../content/locale'
import { formatMediaUrl } from '@/core'
import { ownerOrAdmin } from '@/core'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

import { validateTextLength } from '@/core'

export const profileMediaFields: Field[] = [
  {
    name: 'alt',
    type: 'text',
    maxLength: 255,
    validate: validateTextLength(255, 0, 'Alt Text'),
    label: profileMediaLocales.labelAlt,
  },
  {
    name: 'caption',
    type: 'richText',
    label: profileMediaLocales.labelCaption,
    editor: lexicalEditor({
      features: ({ rootFeatures }) => {
        return [...rootFeatures, FixedToolbarFeature(), InlineToolbarFeature()]
      },
    }),
  },
  {
    name: 'user',
    type: 'relationship',
    relationTo: 'users',
    label: profileMediaLocales.labelUser,
    admin: {
      readOnly: true,
      position: 'sidebar',
    },
  },
]

export const ProfileMedia: CollectionConfig = {
  slug: 'profile-media',
  labels: {
    singular: profileMediaLocales.singularProfileMedia,
    plural: profileMediaLocales.pluralProfileMedia,
  },
  folders: true,
  access: {
    create: authenticated,
    delete: ownerOrAdmin,
    read: anyone,
    update: ownerOrAdmin,
  },
  hooks: {
    beforeValidate: [
      ({ req, data }) => {
        if (req.file && req.file.size > 5 * 1024 * 1024) {
          throw new APIError('File exceeds the 5MB size limit.', 400)
        }

        return data
      },
    ],
    beforeChange: [
      ({ data, req }) => {
        if (!data.alt) {
          data.alt = data.filename
        }

        if (req.user && !data.user) {
          data.user = req.user.id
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
    ...profileMediaFields,
    // ==========================================
    // DEVELOPER: Add your custom fields below
    // ==========================================
  ],
  upload: {
    staticDir: path.resolve(dirname, '../../public/media'),
    adminThumbnail: ({ doc }) => doc.url as string,
    focalPoint: true,
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/tiff'],
  },
}
