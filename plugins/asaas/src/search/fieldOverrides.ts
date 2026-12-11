import { Field } from 'payload'
import { asaasSearchFields } from './asaas-fieldOverrides'

/**
 * Extra fields added to the Search plugin's collection.
 *
 * The core fields (slug, meta, categories) are defined in `./asaas/asaas-fieldOverrides.ts`.
 * Do NOT edit that file directly.
 *
 * To index additional fields from your custom collections, spread `asaasSearchFields`
 * and add your fields below.
 *
 * @example
 * export const searchFields: Field[] = [
 *   ...asaasSearchFields,
 *   { name: 'author', type: 'text', admin: { readOnly: true } },
 * ]
 */
export const searchFields: Field[] = [
  ...asaasSearchFields,
  {
    name: 'titleEn',
    type: 'text',
    admin: { readOnly: true },
  },
  {
    name: 'titleAr',
    type: 'text',
    admin: { readOnly: true },
  },
  {
    name: 'content',
    type: 'textarea',
    admin: {
      readOnly: true,
    },
    index: true,
  },
  {
    name: 'contentEn',
    type: 'textarea',
    admin: {
      readOnly: true,
    },
  },
  {
    name: 'contentAr',
    type: 'textarea',
    admin: {
      readOnly: true,
    },
  },
  {
    name: 'tags',
    type: 'text',
    index: true,
    admin: {
      readOnly: true,
    },
  },
  // Add custom search index fields below:
  { name: 'keywords', type: 'text', hasMany: true },
]
