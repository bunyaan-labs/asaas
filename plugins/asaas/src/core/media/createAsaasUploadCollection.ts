import type { CollectionConfig, Field } from 'payload'
import { anyone } from '../access/anyone'
import { adminOrEditor } from '../access/adminOrEditor'
import { formatMediaUrl } from '../hooks/formatMediaUrl'
import {
  ensureUniqueUploadFilenameBeforeOperation,
  ensureUniqueUploadFilenameBeforeValidate,
} from '../hooks/ensureUniqueUploadFilename'
import { validateTextLength } from '../utils/validations'
import { withMediaPreview } from '../../admin/components/media-preview/withMediaPreview'
import { withMediaRootStaticDir } from './mediaRootFolder'

export interface CreateAsaasUploadCollectionOptions {
  slug: string
  labels?: CollectionConfig['labels']
  adminGroup?: string | Record<string, string>
  staticDir?: string
  fields?: Field[]
  mimeTypes?: string[]
  adminThumbnail?: string | ((args: any) => string | null)
  focalPoint?: boolean
  imageSizes?: any[]
  access?: CollectionConfig['access']
  allowRestrictedFileTypes?: boolean
  admin?: CollectionConfig['admin']
  hooks?: CollectionConfig['hooks']
}

export function createAsaasUploadCollection(
  options: CreateAsaasUploadCollectionOptions,
): CollectionConfig {
  const {
    slug,
    labels,
    adminGroup = 'Uploads',
    staticDir,
    fields = [],
    mimeTypes,
    adminThumbnail = 'thumbnail',
    focalPoint = true,
    imageSizes,
    access,
    allowRestrictedFileTypes,
    hooks,
  } = options

  const defaultFields: Field[] = [
    {
      name: 'alt',
      type: 'text',
      maxLength: 255,
      validate: validateTextLength(255, 0, 'Alt Text'),
      label: 'Alt Text',
      defaultValue: 'image with text',
    },
    {
      name: 'caption',
      type: 'richText',
      label: 'Caption',
    },
    ...fields,
  ]

  return withMediaRootStaticDir(
    withMediaPreview({
      slug,
      labels: labels || {
        singular: slug,
        plural: slug,
      },
      folders: true,
      access: access || {
        create: adminOrEditor,
        delete: adminOrEditor,
        read: anyone,
        update: adminOrEditor,
      },
      hooks: {
        beforeOperation: [
          ...(hooks?.beforeOperation || []),
          ensureUniqueUploadFilenameBeforeOperation,
        ],
        beforeValidate: [
          ...(hooks?.beforeValidate || []),
          ensureUniqueUploadFilenameBeforeValidate,
        ],
        beforeChange: [
          ...(hooks?.beforeChange || []),
          ({ data }) => {
            if (!data.alt && data.filename) {
              data.alt = data.filename
            }
            return data
          },
        ],
        afterRead: [...(hooks?.afterRead || []), formatMediaUrl],
        ...(hooks?.afterChange ? { afterChange: hooks.afterChange } : {}),
        ...(hooks?.afterDelete ? { afterDelete: hooks.afterDelete } : {}),
        ...(hooks?.beforeDelete ? { beforeDelete: hooks.beforeDelete } : {}),
        ...((hooks as any)?.beforeDuplicate
          ? { beforeDuplicate: (hooks as any).beforeDuplicate }
          : {}),
      },
      admin: {
        useAsTitle: 'filename',
        group: false,
        defaultColumns: ['filename', 'mediaPreview', 'mimeType', 'alt', 'caption', 'filesize'],
        ...options.admin,
      },
      fields: defaultFields,
      upload: {
        staticDir: staticDir || `media/${slug}`,
        adminThumbnail,
        focalPoint,
        ...(allowRestrictedFileTypes !== undefined ? { allowRestrictedFileTypes } : {}),
        ...(mimeTypes ? { mimeTypes } : {}),
        ...(imageSizes ? { imageSizes } : {}),
      },
    }),
  )
}
