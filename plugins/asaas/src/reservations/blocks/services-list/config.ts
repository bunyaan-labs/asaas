import type { Block, Field } from 'payload'
import { editableImageField } from '@bunyaan/payload-frontend-editor'
import { servicesListLocales } from './config.locales'

export const ServicesList: Block = {
  slug: 'servicesList',
  imageURL: 'https://cloud.bunyaan.co.uk/services-list.png',
  labels: {
    singular: servicesListLocales.singular,
    plural: servicesListLocales.plural,
  },
  interfaceName: 'ServicesListBlockProps',
  admin: { group: 'Reservations' },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'title',
          type: 'text',
          localized: true,
          label: servicesListLocales.title,
          admin: { width: '50%' },
        },
        {
          name: 'subtitle',
          type: 'text',
          localized: true,
          label: servicesListLocales.subtitle,
          admin: { width: '50%' },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'servicesPerPage',
          type: 'number',
          defaultValue: 9,
          label: servicesListLocales.servicesPerPage,
          min: 3,
          max: 24,
          admin: { width: '33%' },
        },
        {
          name: 'layout',
          type: 'select',
          defaultValue: 'cards',
          label: servicesListLocales.layout,
          options: [
            { label: servicesListLocales.layoutCards, value: 'cards' },
            { label: servicesListLocales.layoutGrid, value: 'grid' },
            { label: servicesListLocales.layoutList, value: 'list' },
          ],
          admin: { width: '33%' },
        },
        {
          name: 'defaultSort',
          type: 'select',
          defaultValue: 'popular',
          label: servicesListLocales.defaultSort,
          options: [
            { label: servicesListLocales.sortPopular, value: 'popular' },
            { label: servicesListLocales.sortNewest, value: 'newest' },
            { label: servicesListLocales.sortPriceAsc, value: 'price-asc' },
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
          label: servicesListLocales.showSearch,
        },
        {
          name: 'showCategories',
          type: 'checkbox',
          defaultValue: true,
          label: servicesListLocales.showCategories,
        },
        {
          name: 'showDuration',
          type: 'checkbox',
          defaultValue: true,
          label: servicesListLocales.showDuration,
        },
        {
          name: 'showPrice',
          type: 'checkbox',
          defaultValue: true,
          label: servicesListLocales.showPrice,
        },
        {
          name: 'showBookingButton',
          type: 'checkbox',
          defaultValue: true,
          label: servicesListLocales.showBookingButton,
        },
        {
          name: 'showRatings',
          type: 'checkbox',
          defaultValue: true,
          label: servicesListLocales.showRatings,
        },
      ],
    },
    {
      name: 'filterByCategory',
      type: 'relationship',
      relationTo: 'categories',
      hasMany: true,
      label: servicesListLocales.filterByCategory,
    },
    {
      name: 'bookingPageSlug',
      type: 'text',
      defaultValue: 'booking',
      label: servicesListLocales.bookingPageSlug,
      admin: {
        description: servicesListLocales.bookingPageSlugDescription,
      },
    },
    {
      name: 'ctaBanner',
      type: 'group',
      label: servicesListLocales.ctaBanner,
      fields: [
        {
          name: 'enabled',
          type: 'checkbox',
          defaultValue: false,
          label: servicesListLocales.enableCta,
        },
        {
          name: 'text',
          type: 'text',
          localized: true,
          label: servicesListLocales.ctaText,
        },
        {
          name: 'subtext',
          type: 'text',
          localized: true,
          label: servicesListLocales.ctaSubtext,
        },
        editableImageField({
          asGroup: true,
          overrides: {
            name: 'ctaImage',
            label: servicesListLocales.ctaImage,
          },
        }) as Field,
      ],
    },
  ],
}
