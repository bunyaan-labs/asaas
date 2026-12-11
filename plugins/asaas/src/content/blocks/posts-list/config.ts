import type { Block, Field } from 'payload'
import { editableImageField } from '@bunyaan/payload-frontend-editor'
import { postsListLocales } from './config.locales'

export const PostsList: Block = {
  slug: 'postsList',
  imageURL: 'https://cloud.bunyaan.co.uk/posts-list.png',
  labels: {
    singular: postsListLocales.singular,
    plural: postsListLocales.plural,
  },
  interfaceName: 'PostsListBlockProps',
  admin: { group: 'Content & Layout' },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'title',
          type: 'text',
          localized: true,
          label: postsListLocales.title,
          admin: { width: '60%' },
        },
        {
          name: 'subtitle',
          type: 'text',
          localized: true,
          label: postsListLocales.subtitle,
          admin: { width: '40%' },
        },
      ],
    },
    editableImageField({
      asGroup: true,
      overrides: {
        name: 'heroImage',
        label: postsListLocales.heroImage,
      },
    }) as Field,
    {
      type: 'row',
      fields: [
        {
          name: 'postsPerPage',
          type: 'number',
          defaultValue: 9,
          label: postsListLocales.postsPerPage,
          min: 3,
          max: 24,
          admin: { width: '33%' },
        },
        {
          name: 'layout',
          type: 'select',
          defaultValue: 'grid',
          label: postsListLocales.layout,
          options: [
            { label: 'Grid', value: 'grid' },
            { label: 'List', value: 'list' },
            { label: 'Masonry', value: 'masonry' },
          ],
          admin: { width: '33%' },
        },
        {
          name: 'defaultSort',
          type: 'select',
          defaultValue: 'newest',
          label: postsListLocales.defaultSort,
          options: [
            { label: postsListLocales.sortNewest, value: 'newest' },
            { label: postsListLocales.sortOldest, value: 'oldest' },
            { label: postsListLocales.sortPopular, value: 'popular' },
          ],
          admin: { width: '33%' },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'showSearch',
          type: 'checkbox',
          defaultValue: true,
          label: postsListLocales.showSearch,
        },
        {
          name: 'showCategories',
          type: 'checkbox',
          defaultValue: true,
          label: postsListLocales.showCategories,
        },
        {
          name: 'showFeaturedImage',
          type: 'checkbox',
          defaultValue: true,
          label: postsListLocales.showFeaturedImage,
        },
        {
          name: 'showAuthor',
          type: 'checkbox',
          defaultValue: true,
          label: postsListLocales.showAuthor,
        },
        {
          name: 'showReadingTime',
          type: 'checkbox',
          defaultValue: true,
          label: postsListLocales.showReadingTime,
        },
      ],
    },
    {
      name: 'pinnedPosts',
      type: 'relationship',
      relationTo: 'posts',
      hasMany: true,
      label: postsListLocales.pinnedPosts,
      admin: {
        description: postsListLocales.pinnedPostsDescription,
      },
    },
    {
      name: 'filterByCategory',
      type: 'relationship',
      relationTo: 'categories',
      hasMany: true,
      label: postsListLocales.filterByCategory,
      admin: {
        description: postsListLocales.filterByCategoryDescription,
      },
    },
  ],
}
