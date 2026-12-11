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
import { reviewMediaLocales } from '../locale'
import { formatMediaUrl } from '@/core'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

import { validateTextLength } from '@/core'
import { getRoleChecks } from '@/auth/roleChecks'

export const reviewMediaFields: Field[] = [
  {
    name: 'alt',
    type: 'text',
    maxLength: 255,
    validate: validateTextLength(255, 0, 'Alt Text'),
    label: reviewMediaLocales.labelAlt,
  },
  {
    name: 'caption',
    type: 'richText',
    label: reviewMediaLocales.labelCaption,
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
    label: reviewMediaLocales.labelUser,
    admin: {
      readOnly: true,
      position: 'sidebar',
    },
  },
]

export const ReviewMedia: CollectionConfig = {
  slug: 'review-media',
  labels: {
    singular: reviewMediaLocales.singularReviewMedia,
    plural: reviewMediaLocales.pluralReviewMedia,
  },
  folders: true,
  access: {
    create: authenticated,
    delete: ({ req }) => {
      if (!req.user) return false
      if (getRoleChecks().isAdmin(req.user) || getRoleChecks().isEditor(req.user)) return true
      return { user: { equals: req.user.id } }
    },
    read: anyone,
    update: ({ req }) => {
      if (!req.user) return false
      if (getRoleChecks().isAdmin(req.user) || getRoleChecks().isEditor(req.user)) return true
      return { user: { equals: req.user.id } }
    },
  },
  hooks: {
    beforeValidate: [
      ({ req, data }) => {
        if (req.file && req.file.size > 10 * 1024 * 1024) {
          throw new APIError('File exceeds the 10MB size limit.', 400)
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
    ...reviewMediaFields,
    // ==========================================
    // DEVELOPER: Add your custom fields below
    // ==========================================
  ],
  upload: {
    staticDir: path.resolve(dirname, '../../public/media'),
    adminThumbnail: ({ doc }) => doc.url as string,
    focalPoint: true,
    mimeTypes: [
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif',
      'image/tiff',
      'video/mp4',
      'video/mov',
      'video/webm',
    ],
  },
}
