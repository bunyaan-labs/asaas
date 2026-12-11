import { CollectionConfig, APIError, Field } from 'payload'
import {
  FixedToolbarFeature,
  InlineToolbarFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical'
import path from 'path'
import { fileURLToPath } from 'url'
import { authenticated, ownerOrAdmin } from '../auth/roleChecks'
import { getRoleChecksFromPayload } from '../utils/config'
import { contactMediaLocales } from './contactMedia.locales'
import { formatMediaUrl } from '../utils/formatMediaUrl'
import { validateTextLength } from '../utils/validators'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

/**
 * Options for creating the ContactMedia collection.
 */
export interface ContactMediaOptions {
  /**
   * Slug of the users collection for relationships.
   * @default 'users'
   */
  usersCollection?: string
  /**
   * Static directory for uploaded media files.
   * @default path.resolve(__dirname, '../../public/media')
   */
  staticDir?: string
}

/**
 * Creates the fields array for ContactMedia, with configurable users collection.
 */
export function createContactMediaFields(usersCollection = 'users'): Field[] {
  return [
    {
      name: 'alt',
      type: 'text',
      maxLength: 255,
      validate: validateTextLength(255, 0, 'Alt Text'),
      label: contactMediaLocales.labelAlt,
    },
    {
      name: 'caption',
      type: 'richText',
      label: contactMediaLocales.labelCaption,
      editor: lexicalEditor({
        features: ({ rootFeatures }) => {
          return [...rootFeatures, FixedToolbarFeature(), InlineToolbarFeature()]
        },
      }),
    },
    {
      name: 'user',
      type: 'relationship',
      relationTo: usersCollection as any,
      label: contactMediaLocales.labelUser,
      admin: {
        readOnly: true, // Only auto-assigned, not manually editable
        position: 'sidebar',
      },
    },
  ]
}

/**
 * Creates a ContactMedia collection config with configurable options.
 *
 * @example
 * ```typescript
 * // With default options
 * const ContactMedia = createContactMediaCollection()
 *
 * // With custom users collection
 * const ContactMedia = createContactMediaCollection({
 *   usersCollection: 'members',
 *   staticDir: '/custom/media/path'
 * })
 * ```
 *
 * @param options - Configuration options
 * @returns A CollectionConfig for contact media
 */
export function createContactMediaCollection(options: ContactMediaOptions = {}): CollectionConfig {
  const { usersCollection = 'users', staticDir } = options

  const resolvedStaticDir = staticDir ?? path.resolve(dirname, '../../public/media')

  return {
    slug: 'contact-media',
    labels: {
      singular: contactMediaLocales.singularContactMedia,
      plural: contactMediaLocales.pluralContactMedia,
    },
    folders: true,
    access: {
      create: authenticated,
      delete: ownerOrAdmin,
      read: ({ req }) => {
        if (!req.user) return false
        const { isAdmin, isEditor } = getRoleChecksFromPayload(req.payload)
        if (isAdmin(req.user) || isEditor(req.user)) return true
        return { user: { equals: req.user.id } }
      },
      update: ({ req }) => {
        if (!req.user) return false
        const { isAdmin, isEditor } = getRoleChecksFromPayload(req.payload)
        if (isAdmin(req.user) || isEditor(req.user)) return true
        return { user: { equals: req.user.id } }
      },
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

          // Auto-bind the uploaded media to the currently authenticated user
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
    fields: createContactMediaFields(usersCollection),
    upload: {
      // Upload to the public/media directory in Next.js making them publicly accessible even outside of Payload
      staticDir: resolvedStaticDir,
      adminThumbnail: ({ doc }) => doc.url as string,
      focalPoint: true,
      mimeTypes: [
        'image/jpeg',
        'image/png',
        'image/webp',
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ],
    },
  }
}

// ── Legacy exports for backward compatibility ────────────────────────────────

/**
 * Default fields for ContactMedia collection.
 * @deprecated Use `createContactMediaFields(usersCollection)` instead for configurable users collection.
 */
export const contactMediaFields: Field[] = createContactMediaFields('users')

/**
 * Default ContactMedia collection config.
 * @deprecated Use `createContactMediaCollection(options)` instead for configurable options.
 */
export const ContactMedia: CollectionConfig = createContactMediaCollection()
