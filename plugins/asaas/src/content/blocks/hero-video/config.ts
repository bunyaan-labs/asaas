import type { Block } from 'payload'

import { buttonField } from '@/core'
import { herovideoLocales } from './config.locales'

export const HeroVideo: Block = {
  slug: 'heroVideo',
  imageURL: '/admin/thumbnails/hero-video-block.png',
  labels: {
    singular: herovideoLocales.singularHeroVideo,
    plural: herovideoLocales.pluralHeroVideos,
  },
  interfaceName: 'HeroVideoBlockProps',
  admin: {
    group: 'Hero',
  },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'title',
          label: herovideoLocales.labelTitle,
          type: 'text',
          required: true,
          localized: true,
          admin: {
            width: '70%',
          },
        },
        {
          name: 'subtitle',
          label: herovideoLocales.labelSubtitle,
          type: 'text',
          localized: true,
          admin: {
            width: '30%',
          },
        },
      ],
    },
    {
      name: 'description',
      label: herovideoLocales.labelDescription,
      type: 'textarea',
      localized: true,
    },
    {
      type: 'row',
      fields: [
        {
          name: 'video',
          label: herovideoLocales.labelVideo,
          type: 'upload',
          relationTo: 'page-media',
          admin: {
            width: '50%',
          },
        },
        {
          name: 'videoUrl',
          label: herovideoLocales.labelVideoUrl,
          type: 'text',
          admin: {
            width: '50%',
          },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'overlayOpacity',
          label: herovideoLocales.labelOverlayOpacity,
          type: 'number',
          min: 0,
          max: 1,
          defaultValue: 0.5,
          admin: {
            step: 0.05,
            width: '50%',
          },
        },
        {
          name: 'height',
          label: herovideoLocales.labelHeight,
          type: 'select',
          options: [
            {
              label: 'Small',
              value: 'sm',
            },
            {
              label: 'Medium',
              value: 'md',
            },
            {
              label: 'Large',
              value: 'lg',
            },
          ],
          defaultValue: 'lg',
          admin: {
            width: '50%',
          },
        },
      ],
    },
    {
      type: 'collapsible',
      label: herovideoLocales.labelPrimaryButton,

      fields: [
        buttonField({
          required: false,
          overrides: {
            name: 'primaryButton',
            label: herovideoLocales.labelPrimaryButton,
          },
        }),
      ],
    },
    {
      type: 'collapsible',
      label: herovideoLocales.labelSecondaryButton,

      fields: [
        buttonField({
          required: false,
          overrides: {
            name: 'secondaryButton',
            label: herovideoLocales.labelSecondaryButton,
          },
        }),
      ],
    },
  ],
}
