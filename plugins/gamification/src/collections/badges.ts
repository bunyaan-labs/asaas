import { CollectionConfig, APIError, Field } from 'payload'
import { onlyAdmin, anyone, adminOrEditor } from '../auth/roleChecks'
import { colourPickerField } from '../utils/fields'
import { gamificationActivityOptions } from '../activityKeys'
import { GamificationEngine } from '../GamificationEngine'
import { badgesLocales } from './badges.locales'
import {
  validateTextLength,
  validateNonNegativeNumber,
  validatePositiveNumber,
} from '../utils/validators'

export const badgesFields: Field[] = [
  {
    name: 'name',
    type: 'text',
    required: true,
    maxLength: 100,
    validate: validateTextLength(100, 1, 'Badge Name'),
    label: badgesLocales.labelName,
  },
  {
    type: 'tabs',
    tabs: [
      {
        label: badgesLocales.labelGeneralInfo,
        fields: [
          {
            name: 'description',
            type: 'textarea',
            maxLength: 1000,
            validate: validateTextLength(1000, 0, 'Badge Description'),
            label: badgesLocales.labelDescription,
          },
          {
            name: 'enabled',
            type: 'checkbox',
            required: false,
            defaultValue: true,
            access: { read: onlyAdmin as any },
            label: badgesLocales.labelEnabled,
          },
        ],
      },
      {
        label: badgesLocales.labelLevel__Appearance,
        fields: [
          {
            type: 'row',
            fields: [
              {
                name: 'levelName',
                type: 'text',
                required: false,
                maxLength: 50,
                validate: validateTextLength(50, 0, 'Level Name'),
                label: badgesLocales.labelLevelName,
                admin: {
                  width: '33%',
                  placeholder: 'e.g. Bronze, Silver, Gold',
                },
              },
              {
                name: 'sortOrder',
                type: 'number',
                min: 0,
                validate: validateNonNegativeNumber('Sort Order'),
                required: true,
                access: { read: onlyAdmin as any },
                label: badgesLocales.labelSortOrder,
                admin: {
                  width: '33%',
                  description: badgesLocales.descriptionNumericOrderForBa,
                },
              },
              colourPickerField({
                name: 'color',
                label: badgesLocales.labelColor,
                admin: {
                  width: '34%',
                },
              }),
            ],
          },
          {
            type: 'row',
            fields: [
              {
                name: 'iconType',
                type: 'select',
                label: badgesLocales.labelIconType,
                defaultValue: 'none',
                options: [
                  { label: badgesLocales.labelNone, value: 'none' },
                  { label: badgesLocales.labelUpload, value: 'upload' },
                  {
                    label: badgesLocales.labelIconClass,
                    value: 'iconClass',
                  },
                ],
                admin: {
                  width: '33%',
                },
              },
              {
                name: 'uploadedIcon',
                type: 'upload',
                relationTo: 'badge-media',
                label: badgesLocales.labelUploadedIcon,
                required: false,
                admin: {
                  width: '33%',
                  condition: (_, siblingData) => siblingData?.iconType === 'upload',
                },
              },
              {
                name: 'iconClass',
                type: 'text',
                label: badgesLocales.labelIconClass1,
                required: false,
                admin: {
                  width: '33%',
                  placeholder: 'e.g. LuAward, LuMedal, LuStar',
                  description: badgesLocales.descriptionOptionalIconNameF,
                  condition: (_, siblingData) => siblingData?.iconType === 'iconClass',
                },
              },
            ],
          },
        ],
      },
      {
        label: badgesLocales.labelRules__Logic,
        fields: [
          {
            type: 'row',
            fields: [
              {
                name: 'activity',
                type: 'select',
                required: true,
                access: { read: onlyAdmin as any },
                label: badgesLocales.labelActivity,
                options: gamificationActivityOptions,
                admin: {
                  width: '50%',
                  description: badgesLocales.descriptionSelectTheUserActi,
                },
              },
              {
                name: 'actionType',
                type: 'select',
                required: true,
                access: { read: onlyAdmin as any },
                label: badgesLocales.labelActionType,
                options: [
                  {
                    label: badgesLocales.labelCount,
                    value: 'count',
                  },
                  {
                    label: badgesLocales.labelSum,
                    value: 'sum',
                  },
                  {
                    label: badgesLocales.labelStreak,
                    value: 'streak',
                  },
                  {
                    label: badgesLocales.labelUniqueCount,
                    value: 'unique_count',
                  },
                  {
                    label: badgesLocales.labelTopRank,
                    value: 'top_rank',
                  },
                ],
                admin: {
                  width: '50%',
                  description: badgesLocales.descriptionHowToAggregateAct,
                },
              },
            ],
          },
          {
            type: 'row',
            fields: [
              {
                name: 'operator',
                type: 'select',
                required: true,
                access: { read: onlyAdmin as any },
                label: badgesLocales.labelOperator,
                options: [
                  { label: badgesLocales.labelGreaterThan, value: 'greater_than' },
                  {
                    label: badgesLocales.labelGreaterThanEqual,
                    value: 'greater_than_equal',
                  },
                  { label: badgesLocales.labelEqual, value: 'equal' },
                  { label: badgesLocales.labelNotEqual, value: 'not_equal' },
                  { label: badgesLocales.labelLessThan, value: 'less_than' },
                  {
                    label: badgesLocales.labelLessThanOrEqual,
                    value: 'less_than_or_equal',
                  },
                ],
                admin: {
                  width: '33%',
                  description: badgesLocales.descriptionHowToCompareCurre,
                },
              },
              {
                name: 'targetValue',
                type: 'number',
                min: 1,
                validate: validatePositiveNumber('Target Value'),
                required: true,
                access: { read: onlyAdmin as any },
                label: badgesLocales.labelTargetValue,
                admin: {
                  width: '33%',
                  description: badgesLocales.descriptionTheNumberTheUser,
                },
              },
              {
                name: 'period',
                type: 'select',
                required: true,
                access: { read: onlyAdmin as any },
                label: badgesLocales.labelPeriod,
                options: [
                  { label: badgesLocales.labelAllTime, value: 'all_time' },
                  { label: badgesLocales.labelMonthly, value: 'monthly' },
                  { label: badgesLocales.labelWeekly, value: 'weekly' },
                  { label: badgesLocales.labelDaily, value: 'daily' },
                ],
                admin: {
                  width: '34%',
                  description: badgesLocales.descriptionTimeWindowForCoun,
                },
              },
            ],
          },
        ],
      },
    ],
  },
  {
    name: 'generateSlug',
    type: 'checkbox',
    defaultValue: true,
    access: { read: onlyAdmin as any },
    admin: {
      position: 'sidebar',
      description: badgesLocales.descriptionWhenEnabled_TheSl,
    },
    label: badgesLocales.labelGenerateSlug,
  },
  {
    name: 'slug',
    type: 'text',
    required: true,
    index: true,
    admin: {
      position: 'sidebar',
    },
    label: badgesLocales.labelSlug,
  },
]

export function createBadgesFields(targetCollections?: string[]): Field[] {
  const hasTargetCollections = Array.isArray(targetCollections) && targetCollections.length > 0

  const targetField: Field = hasTargetCollections
    ? {
        name: 'targetItem',
        type: 'relationship',
        relationTo: targetCollections as any,
        required: false,
        access: { read: onlyAdmin as any },
        label: badgesLocales.labelTargetItem,
        admin: {
          description: badgesLocales.descriptionTargetItem,
          condition: (_, siblingData) =>
            siblingData?.activity === 'product_purchased' ||
            siblingData?.activity === 'service_booked',
        },
      }
    : {
        name: 'targetId',
        type: 'text',
        required: false,
        access: { read: onlyAdmin as any },
        label: badgesLocales.labelTargetId,
        admin: {
          description: badgesLocales.descriptionTargetId,
          condition: (_, siblingData) =>
            siblingData?.activity === 'product_purchased' ||
            siblingData?.activity === 'service_booked',
        },
      }

  const baseFields = badgesFields.map((field) => {
    if (field.type !== 'tabs') return field
    return {
      ...field,
      tabs: field.tabs.map((tab) => {
        if (tab.label !== badgesLocales.labelRules__Logic) return tab
        return {
          ...tab,
          fields: [...tab.fields, targetField],
        }
      }),
    }
  })

  return baseFields
}

function extractTargetKey(doc: Record<string, any> | null | undefined): string {
  if (!doc) return ''
  const rawItem = doc.targetItem
  if (rawItem) {
    const val = typeof rawItem === 'object' && 'value' in rawItem ? rawItem.value : rawItem
    const id = typeof val === 'object' && val !== null ? val.id : val
    if (id !== undefined && id !== null && String(id).trim() !== '') {
      const rel = typeof rawItem === 'object' && rawItem.relationTo ? `${rawItem.relationTo}:` : ''
      return `${rel}${String(id)}`
    }
  }
  const rawTargetId = doc.targetId
  if (typeof rawTargetId === 'string' && rawTargetId.trim()) {
    return rawTargetId.trim()
  }
  return ''
}

export function createBadgesCollection(targetCollections?: string[]): CollectionConfig {
  return {
    slug: 'badges',
    labels: {
      singular: badgesLocales.singularBadge,
      plural: badgesLocales.pluralBadges,
    },
    admin: {
      useAsTitle: 'name',
      group: badgesLocales.groupGamification,
      defaultColumns: [
        'name',
        'slug',
        'sortOrder',
        'activity',
        'actionType',
        'targetValue',
        'enabled',
      ],
    },
    access: {
      create: adminOrEditor,
      read: anyone,
      update: adminOrEditor,
      delete: adminOrEditor,
    },
    fields: createBadgesFields(targetCollections),
    hooks: {
      beforeValidate: [
        ({ data }) => {
          if (!data) return data
          if ((data as any).generateSlug === false) return data

          const slugify = (input: string): string =>
            input
              .toLowerCase()
              .trim()
              .replace(/['"]/g, '')
              .replace(/[^\p{L}\p{N}]+/gu, '-')
              .replace(/^-+|-+$/g, '')

          const name = (data as any).name
          if (typeof name !== 'string' || !name.trim()) return data
          ;(data as any).slug = slugify(name)
          return data
        },
        async ({ data, req, originalDoc }) => {
          if (!data) return data
          // Check for duplicate activity+actionType+sortOrder+target on every save (including drafts)
          // so two admins cannot create conflicting badges simultaneously, even as drafts.
          const { activity, actionType, sortOrder } = data as any
          if (!activity || !actionType || sortOrder === undefined || sortOrder === null) return data
          const payload = req.payload

          const queryConditions: any[] = [
            { activity: { equals: activity } },
            { actionType: { equals: actionType } },
            { sortOrder: { equals: sortOrder } },
          ]

          if (originalDoc?.id) {
            queryConditions.push({ id: { not_equals: originalDoc.id } })
          }

          const existing = await payload.find({
            collection: 'badges',
            where: {
              and: queryConditions,
            },
            limit: 50,
            pagination: false,
            depth: 0,
            overrideAccess: true,
          })
          const incomingTarget = extractTargetKey(data as any)
          const hasConflict = existing?.docs?.some(
            (doc: any) => extractTargetKey(doc) === incomingTarget,
          )
          if (hasConflict) {
            // Throw an APIError so the admin UI displays the custom message
            throw new APIError(
              'A badge with this activity, action type, and order already exists.',
              400,
              [
                {
                  field: 'activity',
                  message: 'A badge with this activity, action type, and order already exists.',
                },
              ],
              true,
            )
          }
          return data
        },
      ],
      afterChange: [
        ({ doc, req }) => {
          const badge = doc as any

          if (!badge?.enabled || !badge?.activity || !badge?.id) return doc

          // Use setImmediate to push re-evaluation to the next event loop iteration,
          // decoupling it from the admin save request so the save always returns quickly.
          setImmediate(async () => {
            try {
              const payload = req.payload

              // Issue #4 fix: collect unique userIds efficiently.
              // With MongoDB, group at the DB level (no rows transferred).
              // Without MongoDB, paginate in batches of 200 instead of loading all docs.
              let userIds: Set<string>

              const mongoDb: any = (payload.db as any)?.connection?.db ?? null

              if (mongoDb) {
                const result: Array<{ _id: string }> = await mongoDb
                  .collection('user-activity-logs')
                  .aggregate([
                    { $match: { activityKey: badge.activity } },
                    { $group: { _id: { $toString: '$user' } } },
                  ])
                  .toArray()
                userIds = new Set(result.map((r) => r._id).filter(Boolean))
              } else {
                // Paginated fallback — never loads more than 200 docs at a time
                userIds = new Set<string>()
                let page = 1
                while (true) {
                  const batch = await payload.find({
                    collection: 'user-activity-logs',
                    where: { activityKey: { equals: badge.activity } },
                    limit: 200,
                    page,
                    overrideAccess: true,
                  })
                  for (const log of batch.docs) {
                    const id = typeof log.user === 'object' ? (log.user as any)?.id : log.user
                    if (id) userIds.add(String(id))
                  }
                  if (!batch.hasNextPage) break
                  page++
                }
              }

              // Re-evaluate each affected user, passing the resolved payload to avoid
              // a fresh getPayload() import per user (piggybacks on issue #17 fix)
              for (const userId of userIds) {
                try {
                  await GamificationEngine.updateProgress(userId, badge, payload)
                } catch (err) {
                  payload.logger?.error?.(
                    `[Gamification] afterChange: Error updating badge "${badge.name}" for user "${userId}": ${String(err)}`,
                  )
                }
              }
            } catch (err) {
              req.payload.logger?.error?.(`[Gamification] afterChange hook error: ${String(err)}`)
            }
          })

          return doc
        },
      ],
    },
    versions: {
      // Disable autosave on badge rules: otherwise visiting `/admin/collections/badges/create`
      // immediately runs `payload.create({ data: {}, draft: true })` during SSR before required
      // fields/slug are entered, which turns any DB uniqueness failure into a blank Create view.
      drafts: true,
    },
  }
}

export const Badges: CollectionConfig = createBadgesCollection()
