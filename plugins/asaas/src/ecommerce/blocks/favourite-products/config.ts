import type { Block, Field } from 'payload'
import { editableImageField } from '@bunyaan/payload-frontend-editor'
import { favouriteProductsLocales } from './config.locales'

export const FavouriteProducts: Block = {
  slug: 'favouriteProducts',
  imageURL: 'https://cloud.bunyaan.co.uk/favorite-products.png',
  labels: {
    singular: favouriteProductsLocales.singular,
    plural: favouriteProductsLocales.plural,
  },
  interfaceName: 'FavouriteProductsBlockProps',
  admin: {
    group: 'eCommerce',
  },
  fields: [
    {
      name: 'alternateBgColor',
      type: 'checkbox',
      label: favouriteProductsLocales.labelAlternateBgColor,
      defaultValue: false,
    },
    editableImageField({
      asGroup: true,
      overrides: {
        name: 'bannerImage',
        label: favouriteProductsLocales.bannerImage,
      },
    }) as Field,
    {
      name: 'title',
      type: 'text',
      localized: true,
      label: favouriteProductsLocales.title,
      defaultValue: ({ locale }: any) =>
        locale === 'ar' ? 'قائمة مفضلاتي' : 'My Favourite Products',
    },
    {
      name: 'subtitle',
      type: 'textarea',
      localized: true,
      label: favouriteProductsLocales.subtitle,
      defaultValue: ({ locale }: any) =>
        locale === 'ar'
          ? 'استعرض المنتجات التي قمت بحفظها في قائمة رغباتك وأضفها لسلة التسوق بنقرة واحدة.'
          : 'Browse items saved to your personal wishlist and add them directly to your shopping cart.',
    },
    {
      type: 'row',
      fields: [
        {
          name: 'layout',
          type: 'select',
          label: favouriteProductsLocales.layout,
          defaultValue: 'grid',
          options: [
            { label: 'Grid', value: 'grid' },
            { label: 'List', value: 'list' },
          ],
          admin: {
            width: '25%',
          },
        },
        {
          name: 'columns',
          type: 'select',
          label: favouriteProductsLocales.columns,
          defaultValue: '3',
          options: [
            { label: '2 Columns', value: '2' },
            { label: '3 Columns', value: '3' },
            { label: '4 Columns', value: '4' },
          ],
          admin: {
            width: '25%',
            condition: (_, siblingData) => siblingData?.layout !== 'list',
          },
        },
        {
          name: 'showAddToCart',
          type: 'checkbox',
          label: favouriteProductsLocales.showAddToCart,
          defaultValue: true,
          admin: {
            width: '25%',
          },
        },
        {
          name: 'showRating',
          type: 'checkbox',
          label: favouriteProductsLocales.showRating,
          defaultValue: true,
          admin: {
            width: '25%',
          },
        },
      ],
    },
  ],
}
