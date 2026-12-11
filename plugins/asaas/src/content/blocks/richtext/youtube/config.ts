import { Block } from 'payload'

export const youtubeVideoBlock: Block = {
  slug: 'youtubeVideo',
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'videoUrl',
          label: 'Video URL',
          type: 'text',
          required: true,
        },
        {
          name: 'title',
          label: 'Title',
          type: 'text',
          required: false,
        },
      ],
    },
  ],
}
