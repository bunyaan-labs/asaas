import type { Block } from 'payload'
import { buttonField } from '@/core'
import { herocarouselLocales } from './config.locales'

export const HeroCarousel: Block = {
  slug: 'heroCarousel',
  imageURL: '/admin/thumbnails/hero-carousel-block.png',
  labels: {
    singular: herocarouselLocales.singularHeroCarousel,
    plural: herocarouselLocales.pluralHeroCarousels,
  },
  interfaceName: 'HeroCarouselBlockProps',
  admin: {
    group: 'Hero',
  },
  fields: [
    {
      name: 'slides',
      label: herocarouselLocales.labelSlides,
      type: 'array',
      minRows: 1,
      fields: [
        {
          name: 'image',
          label: herocarouselLocales.labelImage,
          type: 'upload',
          relationTo: 'page-media',
          required: true,
        },
        {
          name: 'title',
          label: herocarouselLocales.labelTitle,
          type: 'text',
          localized: true,
          maxLength: 100,
          required: true,
        },
        {
          name: 'description',
          label: herocarouselLocales.labelDescription,
          type: 'textarea',
          localized: true,
          maxLength: 250,
        },
        {
          type: 'collapsible',
          label: herocarouselLocales.labelPrimaryButton,

          fields: [
            buttonField({
              required: false,
              overrides: {
                name: 'primaryButton',
                label: herocarouselLocales.labelPrimaryButton,
              },
            }),
          ],
        },
        {
          type: 'collapsible',
          label: herocarouselLocales.labelSecondaryButton,
          admin: {
            initCollapsed: true,
          },
          fields: [
            buttonField({
              required: false,
              overrides: {
                name: 'secondaryButton',
                label: herocarouselLocales.labelSecondaryButton,
              },
            }),
          ],
        },
      ],
    },
    {
      name: 'autoPlay',
      label: herocarouselLocales.labelAutoPlay,
      type: 'checkbox',
      defaultValue: true,
    },
  ],
}
