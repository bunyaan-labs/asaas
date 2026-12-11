import { CollectionConfig, APIError, Field } from 'payload'
import path from 'path'
import { fileURLToPath } from 'url'
import { anyone, adminOrEditor } from '../auth/roleChecks'
import { badgeMediaLocales } from '../locale'
import { formatMediaUrl } from '../utils/formatMediaUrl'
import { validateTextLength } from '../utils/validators'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

// ─────────────────────────────────────────────────────────────────────────────
// Field factory (issue #15 — was hardcoded to 'users')
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns the fields array for `badge-media`, parameterised by the users-collection
 * slug so it stays consistent with the plugin's `usersCollection` option.
 */
export function createBadgeMediaFields(usersCollection = 'users'): Field[] {
  return [
    {
      name: 'alt',
      type: 'text',
      maxLength: 255,
      validate: validateTextLength(255, 0, 'Alt Text'),
      label: badgeMediaLocales.labelAlt,
    },
    {
      name: 'user',
      type: 'relationship',
      relationTo: usersCollection as any, // was hardcoded to 'users'
      label: badgeMediaLocales.labelUser,
      admin: {
        readOnly: true,
        position: 'sidebar',
      },
    },
  ]
}

/**
 * Static field export using the default `'users'` relationship.
 * Kept for backward compatibility.
 */
export const badgeMediaFields: Field[] = createBadgeMediaFields()

// ─────────────────────────────────────────────────────────────────────────────
// Collection factory
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Creates the `badge-media` collection with a configurable user relationship.
 *
 * @param usersCollection - Slug of the collection that holds user documents.
 *   Defaults to `'users'`.
 */
export function createBadgeMediaCollection(usersCollection = 'users'): CollectionConfig {
  return {
    slug: 'badge-media',
    labels: {
      singular: badgeMediaLocales.singularBadgeMedia,
      plural: badgeMediaLocales.pluralBadgeMedia,
    },
    folders: true,
    access: {
      create: adminOrEditor,
      delete: adminOrEditor,
      read: anyone,
      update: adminOrEditor,
    },
    hooks: {
      beforeValidate: [
        ({ req, data }) => {
          if (req.file && req.file.size > 2 * 1024 * 1024) {
            throw new APIError('File exceeds the 2MB size limit.', 400)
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
      group: badgeMediaLocales.groupUploads,
      defaultColumns: ['filename', 'mimeType', 'alt', 'filesize'],
    },
    fields: createBadgeMediaFields(usersCollection),
    upload: {
      staticDir: path.resolve(dirname, '../../public/badge-media'),
      adminThumbnail: ({ doc }) => doc.url as string,
      focalPoint: true,
      allowRestrictedFileTypes: true,
      mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml'],
    },
  }
}

/** Static export using the default `'users'` relationship — kept for backward compatibility. */
export const BadgeMedia: CollectionConfig = createBadgeMediaCollection()
