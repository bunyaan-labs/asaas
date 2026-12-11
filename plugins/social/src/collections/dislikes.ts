import type { CollectionConfig } from 'payload'

import type { SanitizedSocialConfig } from '../types'

import { isAuthenticated } from '../access/isAuthenticated'
import { isOwnerOrAdmin } from '../access/isOwnerOrAdmin'
import { createEnforceUniqueness } from '../hooks/enforceUniqueness'
import { enforceUser } from '../hooks/enforceUser'
import {
  createRecalculateAfterChange,
  createRecalculateAfterDelete,
} from '../hooks/recalculateAggregates'
import { createValidateTarget } from '../hooks/validateTarget'

/**
 * Creates the `social-dislikes` collection config.
 *
 * Only created if any collection has dislikes enabled.
 * Same structure as likes — mutual exclusivity with likes is
 * handled in the endpoint handler.
 */
export function createDislikesCollection(config: SanitizedSocialConfig): CollectionConfig {
  return {
    slug: config.collectionSlugs.dislikes,
    access: {
      create: isAuthenticated,
      delete: isOwnerOrAdmin(config),
      read: isOwnerOrAdmin(config),
      update: isOwnerOrAdmin(config),
    },
    admin: {
      defaultColumns: ['user', 'targetCollection', 'targetDoc', 'createdAt'],
      group: config.adminGroup,
      useAsTitle: 'targetDoc',
    },
    fields: [
      {
        name: 'user',
        type: 'relationship',
        admin: { readOnly: true },
        index: true,
        relationTo: config.usersCollectionSlug as any,
        required: true,
      },
      {
        name: 'targetCollection',
        type: 'text',
        admin: { readOnly: true },
        index: true,
        required: true,
      },
      {
        name: 'targetDoc',
        type: 'text',
        admin: { readOnly: true },
        index: true,
        required: true,
      },
    ],
    hooks: {
      afterChange: [createRecalculateAfterChange(config)],
      afterDelete: [createRecalculateAfterDelete(config)],
      beforeChange: [
        enforceUser,
        createEnforceUniqueness(config.collectionSlugs.dislikes),
        createValidateTarget(config),
      ],
    },
    indexes: [
      {
        fields: ['targetCollection', 'targetDoc'],
      },
      {
        fields: ['targetCollection', 'targetDoc', 'user'],
        unique: true,
      },
      {
        fields: ['user', 'targetCollection'],
      },
    ],
    timestamps: true,
  }
}
