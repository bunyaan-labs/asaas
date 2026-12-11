import type { Block, Field } from 'payload'
import { editableImageField } from '@bunyaan/payload-frontend-editor'
import { featuredPostLocales } from './config.locales'

export const FeaturedPost: Block = {
  slug: 'featuredPost',
  imageURL: 'https://cloud.bunyaan.co.uk/featured-post.png',
  interfaceName: 'FeaturedPostBlockProps',
  labels: {
    singular: featuredPostLocales.singularFeaturedPost,
    plural: featuredPostLocales.pluralFeaturedPosts,
  },
  admin: {
    group: 'Content & Layout',
  },
  fields: [
    {
      name: 'alternateBgColor',
      type: 'checkbox',
      label: featuredPostLocales.labelAlternateBgColor,
      defaultValue: false,
    },
    {
      name: 'badge',
      type: 'text',
      localized: true,
      label: featuredPostLocales.labelBadge,
    },
    {
      name: 'sectionTitle',
      type: 'text',
      localized: true,
      label: featuredPostLocales.labelSectionTitle,
    },
    {
      name: 'post',
      type: 'relationship',
      relationTo: 'posts',
      label: featuredPostLocales.labelPost,
    },
    editableImageField({
      relationTo: 'page-media',
      overrides: {
        name: 'image',
        label: featuredPostLocales.labelImage,
      },
    }) as Field,
    {
      name: 'ctaLabel',
      type: 'text',
      localized: true,
      label: featuredPostLocales.labelCtaLabel,
    },
  ],
}
