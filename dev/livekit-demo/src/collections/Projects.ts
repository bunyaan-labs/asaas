import type { CollectionConfig } from 'payload'
import {
  buttonField,
  categoryField,
  colourPickerField,
  countryField,
  currencyField,
  editableImageField,
  iconField,
  parentField,
  breadcrumbsField,
  relationalMediaPreviewField,
  seoTab,
  telephoneField,
  validateNonNegativeNumber,
  validateTextLength,
} from '@bunyaan/asaas/fields'
import { createNotificationHook, createGamificationHook } from '@bunyaan/asaas/plugins'
import { isAdmin, isEditor } from '@bunyaan/asaas/auth'

/**
 * Projects collection showcasing how host applications utilize Asaas Foundation
 * custom schema fields, validators, Admin UI components, and event hooks:
 * - Method 1: Co-located Collection Icon (admin.icon)
 * - Category Hierarchy with Tree Selector (categoryField)
 * - Frontend Inline-Editable Cover Image (editableImageField)
 * - Lightbox & PDF Relational Media Preview (relationalMediaPreviewField)
 * - Polymorphic Action Button (buttonField)
 * - Custom Color Picker with Clear Swatch (colourPickerField)
 * - Lucide Icon Selector (iconField)
 * - Standardized ISO Country Selection (countryField)
 * - Multi-Currency Select (currencyField)
 * - International Telephone Input (telephoneField)
 * - Nested Docs Parent & Breadcrumbs (parentField, breadcrumbsField)
 * - Comprehensive SEO Suite (seoTab)
 * - Built-in Validators (validateTextLength, validateNonNegativeNumber)
 * - Cross-Plugin Hooks (createNotificationHook, createGamificationHook)
 */
export const Projects: CollectionConfig = {
  slug: 'projects',
  labels: {
    singular: 'Project',
    plural: 'Projects',
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'status', 'categories', 'clientPhone', 'updatedAt'],
    group: 'Platform',
    // Method 1: Co-located collection SVG icon (automatically extracted and registered by asaasPlugin)
    custom: {
      icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/><path d="M8 10v4"/><path d="M12 10v2"/><path d="M16 10v6"/></svg>',
    },
  },
  access: {
    read: () => true,
    create: ({ req }: any) => isAdmin(req?.user) || isEditor(req?.user),
    update: ({ req }: any) => isAdmin(req?.user) || isEditor(req?.user),
    delete: ({ req }: any) => isAdmin(req?.user),
  },
  hooks: {
    afterChange: [
      createNotificationHook({
        event: 'project.updated',
        getData: (doc: any) => ({
          title: doc?.title,
          status: doc?.status,
        }),
      }),
      createGamificationHook({
        activityKey: 'project.published',
        getUserId: (_doc: any, req: any) => req?.user?.id,
      }),
    ],
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
      localized: true,
      validate: validateTextLength(150, 3, 'Project Title'),
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'status',
      type: 'select',
      options: [
        { label: 'Draft', value: 'draft' },
        { label: 'Published', value: 'published' },
        { label: 'Archived', value: 'archived' },
      ],
      defaultValue: 'draft',
      admin: {
        position: 'sidebar',
      },
    },
    ...telephoneField({
      name: 'clientPhone',
      label: 'Client Contact Number',
      admin: {
        position: 'sidebar',
      },
    }),
    parentField({
      relationTo: 'projects',
    }),
    breadcrumbsField({
      relationTo: 'projects',
    }),
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Project Details',
          fields: [
            {
              type: 'row',
              fields: [
                categoryField({
                  rootSlug: 'projects',
                  name: 'categories',
                  hasMany: true,
                  overrides: {
                    admin: { width: '50%' },
                  },
                }),
                countryField({
                  name: 'location',
                  label: 'Project Location',
                  overrides: {
                    admin: { width: '50%' },
                  },
                }),
              ],
            },
            {
              type: 'row',
              fields: [
                currencyField({
                  name: 'currency',
                  defaultValue: 'USD',
                  overrides: {
                    admin: { width: '33%' },
                  },
                }),
                {
                  name: 'budget',
                  type: 'number',
                  label: 'Estimated Budget',
                  validate: validateNonNegativeNumber('Budget'),
                  admin: { width: '33%' },
                },
                colourPickerField({
                  name: 'accentColor',
                  label: 'Project Accent Color',
                  defaultValue: '#2563EB',
                  overrides: {
                    admin: { width: '33%' },
                  },
                }),
              ],
            },
            iconField({
              name: 'projectIcon',
              label: 'Project Icon',
            }),
            editableImageField({
              asGroup: true,
              overrides: {
                name: 'coverImage',
                label: 'Cover Image (Frontend Editable)',
              },
            }),
            buttonField({
              asGroup: true,
              overrides: {
                name: 'projectLink',
                label: 'Call to Action Button',
              },
            }),
            {
              name: 'summary',
              type: 'textarea',
              localized: true,
              label: 'Project Summary',
            },
          ],
        },
        {
          label: 'Media Gallery',
          fields: [
            {
              name: 'projectMedia',
              type: 'relationship',
              relationTo: 'projects-media',
              hasMany: true,
              label: 'Project Media',
              admin: {
                description:
                  'Relate and manage multiple media assets from the ProjectsMedia collection.',
              },
            },
            relationalMediaPreviewField({
              relationTo: 'projects-media',
              targetField: 'projectMedia',
              title: 'Project Media Preview',
            }),
          ],
        },
        seoTab({
          name: 'meta',
          label: { en: 'SEO', ar: 'تحسين محركات البحث' },
          uploadsCollection: 'page-media',
        }),
      ],
    },
  ],
}
