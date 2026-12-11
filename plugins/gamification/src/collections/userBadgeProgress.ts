import { CollectionConfig, Field } from 'payload'
import { anyone, adminOrEditor } from '../auth/roleChecks'
import { gamificationActivityOptions } from '../activityKeys'
import { userBadgeProgressLocales } from './userBadgeProgress.locales'
import {
  validateNonNegativeNumber,
  validatePositiveNumber,
  validateNumberBounds,
} from '../utils/validators'

export const userBadgeProgressFields: Field[] = [
  {
    name: 'user',
    type: 'relationship',
    relationTo: 'users',
    required: true,
    index: true,
    label: userBadgeProgressLocales.labelUser,
  },
  {
    name: 'badge',
    type: 'relationship',
    relationTo: 'badges',
    required: true,
    index: true,
    label: userBadgeProgressLocales.labelBadge,
  },
  {
    name: 'activityKey',
    type: 'select',
    index: true,
    label: userBadgeProgressLocales.labelActivityKey,
    options: gamificationActivityOptions,
    admin: {
      description: userBadgeProgressLocales.descriptionTheActivityKeyThi,
    },
  },
  {
    name: 'currentValue',
    type: 'number',
    min: 0,
    validate: validateNonNegativeNumber('Current Value'),
    required: true,
    defaultValue: 0,
    label: userBadgeProgressLocales.labelCurrentValue,
  },
  {
    name: 'targetValue',
    type: 'number',
    min: 1,
    validate: validatePositiveNumber('Target Value'),
    required: true,
    label: userBadgeProgressLocales.labelTargetValue,
  },
  {
    name: 'progressPercentage',
    type: 'number',
    min: 0,
    max: 100,
    validate: validateNumberBounds(0, 100, 'Progress Percentage'),
    required: true,
    defaultValue: 0,
    label: userBadgeProgressLocales.labelProgressPercentage,
  },
  {
    name: 'achieved',
    type: 'checkbox',
    required: true,
    defaultValue: false,
    label: userBadgeProgressLocales.labelAchieved,
  },
  {
    name: 'achievedAt',
    type: 'date',
    label: userBadgeProgressLocales.labelAchievedAt,
  },
]

/**
 * Creates the `user-badge-progress` collection with a configurable user relationship.
 *
 * @param usersCollection - Slug of the collection that holds user documents.
 *   Defaults to `'users'`.
 */
export function createUserBadgeProgressCollection(usersCollection = 'users'): CollectionConfig {
  return {
    slug: 'user-badge-progress',
    labels: {
      singular: userBadgeProgressLocales.singularUserBadgeProgress,
      plural: userBadgeProgressLocales.pluralUserBadgeProgress,
    },
    admin: {
      group: userBadgeProgressLocales.groupGamification,
      defaultColumns: [
        'user',
        'badge',
        'currentValue',
        'targetValue',
        'progressPercentage',
        'achieved',
        'achievedAt',
      ],
    },
    access: {
      create: adminOrEditor,
      read: anyone,
      update: adminOrEditor,
      delete: adminOrEditor,
    },
    fields: [
      {
        name: 'user',
        type: 'relationship',
        relationTo: usersCollection as any,
        required: true,
        index: true,
        label: userBadgeProgressLocales.labelUser,
      },
      {
        name: 'badge',
        type: 'relationship',
        relationTo: 'badges',
        required: true,
        index: true,
        label: userBadgeProgressLocales.labelBadge,
      },
      {
        name: 'activityKey',
        type: 'select',
        index: true,
        label: userBadgeProgressLocales.labelActivityKey,
        options: gamificationActivityOptions,
        admin: {
          description: userBadgeProgressLocales.descriptionTheActivityKeyThi,
        },
      },
      {
        name: 'currentValue',
        type: 'number',
        min: 0,
        validate: validateNonNegativeNumber('Current Value'),
        required: true,
        defaultValue: 0,
        label: userBadgeProgressLocales.labelCurrentValue,
      },
      {
        name: 'targetValue',
        type: 'number',
        min: 1,
        validate: validatePositiveNumber('Target Value'),
        required: true,
        label: userBadgeProgressLocales.labelTargetValue,
      },
      {
        name: 'progressPercentage',
        type: 'number',
        min: 0,
        max: 100,
        validate: validateNumberBounds(0, 100, 'Progress Percentage'),
        required: true,
        defaultValue: 0,
        label: userBadgeProgressLocales.labelProgressPercentage,
      },
      {
        name: 'achieved',
        type: 'checkbox',
        required: true,
        defaultValue: false,
        label: userBadgeProgressLocales.labelAchieved,
      },
      {
        name: 'achievedAt',
        type: 'date',
        label: userBadgeProgressLocales.labelAchievedAt,
      },
    ],
    indexes: [
      {
        fields: ['user', 'badge'],
        unique: true,
      },
    ],
  }
}

/** Static export using the default `'users'` relationship — kept for backward compatibility. */
export const UserBadgeProgress: CollectionConfig = createUserBadgeProgressCollection()
