import type { Block, Field } from 'payload'
import { editableImageField } from '@bunyaan/payload-frontend-editor'
import { productsListLocales } from './config.locales'

export const ProductsList: Block = {
  slug: 'productsList',
  imageURL: 'https://cloud.bunyaan.co.uk/products-list.png',
  labels: {
    singular: productsListLocales.singular,
    plural: productsListLocales.plural,
  },
  interfaceName: 'ProductsListBlockProps',
  admin: { group: 'eCommerce' },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'title',
          type: 'text',
          localized: true,
          label: productsListLocales.title,
          admin: { width: '50%' },
        },
        {
          name: 'subtitle',
          type: 'text',
          localized: true,
          label: productsListLocales.subtitle,
          admin: { width: '50%' },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'productsPerPage',
          type: 'number',
          defaultValue: 12,
          label: productsListLocales.productsPerPage,
          min: 4,
          max: 48,
          admin: { width: '25%' },
        },
        {
          name: 'layout',
          type: 'select',
          defaultValue: 'grid',
          label: productsListLocales.layout,
          options: [
            { label: 'Grid', value: 'grid' },
            { label: 'List', value: 'list' },
          ],
          admin: { width: '25%' },
        },
        {
          name: 'defaultSort',
          type: 'select',
          defaultValue: 'newest',
          label: productsListLocales.defaultSort,
          options: [
            { label: productsListLocales.sortNewest, value: 'newest' },
            { label: productsListLocales.sortPriceAsc, value: 'price-asc' },
            { label: productsListLocales.sortPriceDesc, value: 'price-desc' },
            { label: productsListLocales.sortPopular, value: 'popular' },
          ],
          admin: { width: '25%' },
        },
        {
          name: 'gridColumns',
          type: 'select',
          defaultValue: '3',
          label: productsListLocales.gridColumns,
          options: [
            { label: '2', value: '2' },
            { label: '3', value: '3' },
            { label: '4', value: '4' },
          ],
          admin: { width: '25%' },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'showFilters',
          type: 'checkbox',
          defaultValue: true,
          label: productsListLocales.showFilters,
        },
        {
          name: 'showSearch',
          type: 'checkbox',
          defaultValue: true,
          label: productsListLocales.showSearch,
        },
        {
          name: 'showSorting',
          type: 'checkbox',
          defaultValue: true,
          label: productsListLocales.showSorting,
        },
        {
          name: 'showPriceRange',
          type: 'checkbox',
          defaultValue: true,
          label: productsListLocales.showPriceRange,
        },
        {
          name: 'showRatings',
          type: 'checkbox',
          defaultValue: true,
          label: productsListLocales.showRatings,
        },
        {
          name: 'showAddToCart',
          type: 'checkbox',
          defaultValue: true,
          label: productsListLocales.showAddToCart,
        },
      ],
    },
    {
      name: 'filterByCategory',
      type: 'relationship',
      relationTo: 'categories',
      hasMany: true,
      label: productsListLocales.filterByCategory,
    },
    {
      name: 'featuredProducts',
      type: 'relationship',
      relationTo: 'products',
      hasMany: true,
      label: productsListLocales.featuredProducts,
    },
    {
      name: 'promoBanner',
      type: 'group',
      label: productsListLocales.promoBanner,
      admin: {
        description: productsListLocales.promoBannerDescription,
      },
      fields: [
        {
          name: 'enabled',
          type: 'checkbox',
          defaultValue: false,
          label: productsListLocales.enablePromo,
        },
        {
          name: 'afterRow',
          type: 'number',
          defaultValue: 2,
          label: productsListLocales.afterRow,
        },
        {
          name: 'text',
          type: 'text',
          localized: true,
          label: productsListLocales.promoText,
        },
        editableImageField({
          asGroup: true,
          overrides: {
            name: 'promoImage',
            label: productsListLocales.promoImage,
          },
        }) as Field,
      ],
    },
  ],
}
