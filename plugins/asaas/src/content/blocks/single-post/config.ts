import type { Block } from 'payload'
import { singlePostLocales } from './config.locales'

export const SinglePostBlockConfig: Block = {
  slug: 'singlePost',
  imageURL: 'https://cloud.bunyaan.co.uk/single-post.png',
  labels: {
    singular: singlePostLocales.singular,
    plural: singlePostLocales.plural,
  },
  interfaceName: 'SinglePostBlockProps',
  admin: {
    group: 'Content & Layout',
  },
  fields: [
    {
      name: 'post',
      type: 'relationship',
      relationTo: 'posts',
      label: singlePostLocales.labelPost,
    },
    {
      type: 'row',
      fields: [
        {
          name: 'showRelatedPosts',
          type: 'checkbox',
          defaultValue: true,
          label: singlePostLocales.labelShowRelatedPosts,
          admin: { width: '50%' },
        },
        {
          name: 'showReviews',
          type: 'checkbox',
          defaultValue: true,
          label: singlePostLocales.labelShowReviews,
          admin: { width: '50%' },
        },
      ],
    },
  ],
}

export const SinglePost = SinglePostBlockConfig
