import type { CollectionConfig, Field, Where } from 'payload'
import {
  adminOrEditor,
  authenticatedOrPublished,
  populatePublishedAt,
  validateTextLength,
} from '@/core'
import { pageBlocks } from '@/payload-config/pageBlocks'
import { pageTemplatesLocales } from './locales'

function extractFieldNames(fields: any[]): string[] {
  const names: string[] = []
  if (!Array.isArray(fields)) return names

  for (const field of fields) {
    if (!field) continue
    if (field.name) {
      names.push(field.name)
    }
    if (field.fields && Array.isArray(field.fields)) {
      names.push(...extractFieldNames(field.fields))
    }
    if (field.tabs && Array.isArray(field.tabs)) {
      for (const tab of field.tabs) {
        if (tab.fields && Array.isArray(tab.fields)) {
          names.push(...extractFieldNames(tab.fields))
        }
      }
    }
    if (field.blocks && Array.isArray(field.blocks)) {
      for (const block of field.blocks) {
        if (block.fields && Array.isArray(block.fields)) {
          names.push(...extractFieldNames(block.fields))
        }
      }
    }
  }

  return names
}

export const pageTemplatesFields: Field[] = [
  {
    name: 'title',
    type: 'text',
    required: true,
    maxLength: 200,
    validate: validateTextLength(200, 1, 'Template Title'),
    label: pageTemplatesLocales.labelTitle,
    localized: true,
  },
  {
    name: 'collectionSlug',
    type: 'text',
    required: true,
    index: true,
    maxLength: 120,
    validate: (value: unknown, { req }: any) => {
      if (!value || typeof value !== 'string' || value.trim().length === 0) {
        return 'Target collection slug is required'
      }
      if (value.length > 120) {
        return 'Target collection slug cannot exceed 120 characters'
      }

      const normalized = value.trim().toLowerCase()

      // Validate against registered collections in Payload if available on the request
      if (req?.payload?.config?.collections && Array.isArray(req.payload.config.collections)) {
        const availableSlugs = req.payload.config.collections
          .map((col: any) => (col.slug || '').toLowerCase())
          .filter(Boolean)

        if (!availableSlugs.includes(normalized)) {
          const suggestions = availableSlugs
            .filter(
              (s: string) =>
                !s.includes('-media') &&
                !s.includes('payload-') &&
                s !== 'page-templates' &&
                s !== 'users',
            )
            .slice(0, 8)
            .join(', ')

          return `Collection "${value}" does not exist. Available examples: ${suggestions}`
        }
      }

      return true
    },
    label: pageTemplatesLocales.labelCollectionSlug,
    admin: {
      position: 'sidebar',
      placeholder: 'e.g. posts, products, services',
      description: pageTemplatesLocales.descriptionCollectionSlug,
    },
  },
  {
    name: 'onSlug',
    type: 'text',
    maxLength: 120,
    validate: (value: unknown, { siblingData, data, req }: any) => {
      // Empty or undefined is valid - defaults to document ID
      if (
        value === undefined ||
        value === null ||
        (typeof value === 'string' && value.trim().length === 0)
      ) {
        return true
      }

      if (typeof value !== 'string') {
        return 'Slug field must be a string'
      }

      const trimmed = value.trim()
      const normalized = trimmed.toLowerCase()

      // Built-in document ID references are always valid
      if (normalized === 'id' || normalized === '_id') {
        return true
      }

      const targetSlug = (siblingData?.collectionSlug || data?.collectionSlug || '')
        .trim()
        .toLowerCase()

      // If collections are accessible on req.payload
      if (req?.payload?.config?.collections && Array.isArray(req.payload.config.collections)) {
        if (!targetSlug) {
          return 'Please specify a Target Collection first to validate this field.'
        }

        const targetCol = req.payload.config.collections.find(
          (col: any) => (col.slug || '').toLowerCase() === targetSlug,
        )

        if (!targetCol) {
          return `Target collection "${targetSlug}" does not exist.`
        }

        const validFields = ['id', '_id', ...extractFieldNames(targetCol.fields || [])]
        const fieldExists = validFields.some((f) => f.toLowerCase() === normalized)

        if (!fieldExists) {
          const suggested = Array.from(new Set(validFields))
            .filter(
              (f) =>
                !f.startsWith('_') &&
                ![
                  'lockDocuments',
                  'auth',
                  'hash',
                  'salt',
                  'resetPasswordToken',
                  'resetPasswordExpiration',
                ].includes(f),
            )
            .slice(0, 10)
            .join(', ')

          return `Field "${trimmed}" does not exist in collection "${targetCol.slug}". Available candidate fields: ${suggested} (or leave blank to use document ID).`
        }
      }

      return true
    },
    label: pageTemplatesLocales.labelOnSlug,
    admin: {
      position: 'sidebar',
      placeholder: 'e.g. slug, title, or leave empty for ID',
      description: pageTemplatesLocales.descriptionOnSlug,
    },
  },
  {
    name: 'isDefault',
    type: 'checkbox',
    defaultValue: false,
    label: pageTemplatesLocales.labelIsDefault,
    admin: {
      position: 'sidebar',
      description: pageTemplatesLocales.descriptionIsDefault,
    },
  },
  {
    name: 'publishedAt',
    type: 'date',
    label: pageTemplatesLocales.labelPublishedAt,
    admin: {
      position: 'sidebar',
    },
  },
  {
    type: 'tabs',
    tabs: [
      {
        fields: [
          {
            name: 'layout',
            type: 'blocks',
            blocks: pageBlocks,
            required: false,
            admin: {
              initCollapsed: true,
            },
          },
        ],
        label: pageTemplatesLocales.labelContent,
      },
    ],
  },
]

function isQueryFlagTruthy(value: unknown): boolean {
  return value === true || value === 'true'
}

/**
 * Resolves the ID of the template document being updated inside a Payload
 * collection hook (`originalDoc.id` is populated even when `data.id` is omitted).
 */
export function resolvePageTemplateDocId({
  data,
  originalDoc,
  req,
}: {
  data?: Record<string, any> | null
  originalDoc?: Record<string, any> | null
  req?: any
}): string | number | undefined {
  return originalDoc?.id ?? data?.id ?? req?.id ?? req?.routeParams?.id ?? undefined
}

/**
 * Returns `true` only when a `page-templates` write is publishing live changes
 * rather than saving an autosave or draft version.
 */
export function isPublishingPageTemplateWrite({
  data,
  req,
}: {
  data?: Record<string, any> | null
  req?: any
}): boolean {
  if (!data || typeof data !== 'object') return false
  if (isQueryFlagTruthy(req?.query?.autosave) || isQueryFlagTruthy(req?.autosave)) {
    return false
  }
  return data._status === 'published'
}

/**
 * Clears `isDefault` on any other template for the same collection without
 * reverting `_status` to `'draft'` or prematurely publishing unfinished drafts.
 */
async function demoteOtherDefaultTemplate({
  doc,
  req,
}: {
  doc: Record<string, any>
  req: any
}): Promise<void> {
  const payload = req?.payload
  if (!payload || !doc?.id) return

  if (doc._status === 'draft') {
    await payload.update({
      collection: 'page-templates' as any,
      id: doc.id,
      data: {
        isDefault: false,
        _status: 'draft',
      },
      draft: true,
      overrideAccess: true,
      context: {
        ...(req?.context || {}),
        skipPageTemplateDefaultSync: true,
      },
      req,
    })
    return
  }

  // Prefer targeted DB update on published docs so Payload's updateByID
  // `getLatestCollectionVersion` fallback never copies `_status: 'draft'` (or
  // unrelated WIP draft fields) from an existing autosave onto the live doc.
  if (typeof payload.db?.updateOne === 'function') {
    await payload.db.updateOne({
      collection: 'page-templates',
      id: doc.id,
      data: {
        isDefault: false,
      },
      req,
    })

    if (
      typeof payload.db?.findVersions === 'function' &&
      typeof payload.db?.updateVersion === 'function'
    ) {
      const versionsRes = await payload.db.findVersions({
        collection: 'page-templates',
        where: {
          and: [{ parent: { equals: doc.id } }, { latest: { equals: true } }],
        },
        limit: 1,
        locale: 'all',
        pagination: false,
        req,
      })
      const latestVersion = versionsRes?.docs?.[0]
      if (
        latestVersion?.id &&
        latestVersion.version &&
        latestVersion.version._status !== 'draft' &&
        latestVersion.version.isDefault
      ) {
        await payload.db.updateVersion({
          id: latestVersion.id,
          collection: 'page-templates',
          versionData: {
            createdAt: latestVersion.createdAt,
            latest: true,
            parent: doc.id,
            updatedAt: new Date().toISOString(),
            version: {
              ...latestVersion.version,
              isDefault: false,
            },
          },
          req,
        })
      }
    }
    return
  }

  await payload.update({
    collection: 'page-templates' as any,
    id: doc.id,
    data: {
      isDefault: false,
      _status: 'published',
    },
    draft: false,
    overrideAccess: true,
    context: {
      ...(req?.context || {}),
      skipPageTemplateDefaultSync: true,
    },
    req,
  })
}

export const PageTemplates: CollectionConfig = {
  slug: 'page-templates',
  labels: {
    singular: pageTemplatesLocales.singularPageTemplate,
    plural: pageTemplatesLocales.pluralPageTemplates,
  },
  access: {
    create: adminOrEditor,
    delete: adminOrEditor,
    read: authenticatedOrPublished,
    readVersions: adminOrEditor,
    update: adminOrEditor,
  },
  defaultPopulate: {
    title: true,
    collectionSlug: true,
    onSlug: true,
    isDefault: true,
  } as any,
  admin: {
    defaultColumns: ['title', 'collectionSlug', 'onSlug', 'isDefault', '_status', 'updatedAt'],
    group: pageTemplatesLocales.groupContent,
    useAsTitle: 'title',
    custom: {
      icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="7" x="3" y="3" rx="1"/><rect width="9" height="7" x="3" y="14" rx="1"/><rect width="5" height="7" x="16" y="14" rx="1"/></svg>',
    },
  },
  fields: pageTemplatesFields,
  hooks: {
    beforeChange: [
      populatePublishedAt,
      async ({ data, originalDoc, req, context }) => {
        if (!data) return data

        if (data.collectionSlug && typeof data.collectionSlug === 'string') {
          data.collectionSlug = data.collectionSlug.trim().toLowerCase()
        }

        if (data.onSlug && typeof data.onSlug === 'string') {
          data.onSlug = data.onSlug.trim()
        }

        const currentId = resolvePageTemplateDocId({ data, originalDoc, req })

        // Validate slug field consistency: all templates for the same collection must use the same onSlug field
        if (data.collectionSlug) {
          const normalizedCollection = String(data.collectionSlug).trim().toLowerCase()

          try {
            const whereClause: Where = currentId
              ? {
                  and: [
                    { collectionSlug: { equals: normalizedCollection } },
                    { id: { not_equals: currentId } },
                  ],
                }
              : {
                  collectionSlug: { equals: normalizedCollection },
                }

            const existingTemplates = await req.payload.find({
              collection: 'page-templates' as any,
              where: whereClause,
              limit: 50,
              depth: 0,
              overrideAccess: true,
              req,
            })

            // If there are existing templates for this collection, verify onSlug consistency
            if (existingTemplates.docs && existingTemplates.docs.length > 0) {
              // Find a template that isn't the current one being edited
              const existingTemplate = existingTemplates.docs.find(
                (doc: any) => !currentId || String(doc.id) !== String(currentId),
              )

              if (existingTemplate) {
                const existingOnSlug = (existingTemplate as any).onSlug || 'id'
                const newOnSlug = data.onSlug || 'id'
                const normalizedExisting =
                  existingOnSlug === '' ? 'id' : existingOnSlug.toLowerCase()
                const normalizedNew = newOnSlug === '' ? 'id' : String(newOnSlug).toLowerCase()

                if (normalizedExisting !== normalizedNew) {
                  throw new Error(
                    `Slug field mismatch: All templates for collection "${normalizedCollection}" must use the same slug field. ` +
                      `Existing templates use "${existingOnSlug || 'id'}" but you specified "${newOnSlug || 'id'}". ` +
                      `Please use "${existingOnSlug || 'id'}" for consistency.`,
                  )
                }
              }
            }
          } catch (e: any) {
            // Re-throw validation errors, silently continue for other issues (e.g., collection not initialized)
            if (e.message && e.message.includes('Slug field mismatch')) {
              throw e
            }
          }
        }

        // Only unset isDefault on other templates when actually publishing (never during autosave or draft saves)
        if (
          data.isDefault &&
          data.collectionSlug &&
          isPublishingPageTemplateWrite({ data, req }) &&
          !(context?.skipPageTemplateDefaultSync || req?.context?.skipPageTemplateDefaultSync)
        ) {
          try {
            const normalizedCollection = String(data.collectionSlug).trim().toLowerCase()
            data.collectionSlug = normalizedCollection

            const defaultsAnd: Where[] = [
              { collectionSlug: { equals: normalizedCollection } },
              { isDefault: { equals: true } },
            ]
            if (currentId) {
              defaultsAnd.push({ id: { not_equals: currentId } })
            }

            const existingDefaults = await req.payload.find({
              collection: 'page-templates' as any,
              where: {
                and: defaultsAnd,
              },
              limit: 50,
              depth: 0,
              overrideAccess: true,
              req,
            })

            for (const doc of existingDefaults.docs) {
              if (currentId && String(doc.id) === String(currentId)) continue
              await demoteOtherDefaultTemplate({ doc, req })
            }
          } catch (e) {
            // Silently continue if collection not yet initialized in database
          }
        }
        return data
      },
    ],
  },
  versions: {
    drafts: {
      autosave: {
        interval: 100,
      },
      schedulePublish: true,
    },
    maxPerDoc: 50,
  },
}
