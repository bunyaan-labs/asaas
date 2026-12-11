import type { Block } from 'payload'

export const ProductCategoriesBlock: Block = {
  slug: 'productCategories',
  imageURL: 'https://cloud.bunyaan.co.uk/product-categories.png',
  labels: {
    singular: 'Product Categories',
    plural: 'Product Categories Blocks',
  },
  interfaceName: 'ProductCategoriesBlockProps',
  admin: {
    group: 'eCommerce',
  },
  fields: [
    {
      name: 'alternateBgColor',
      type: 'checkbox',
      label: {
        en: 'Use Alternate Background Color',
        ar: 'استخدام لون خلفية بديل',
      },
      defaultValue: false,
    },
    {
      name: 'heading',
      type: 'text',
      localized: true,
      label: 'Heading',
    },
    {
      name: 'subheading',
      type: 'text',
      localized: true,
      label: 'Subheading',
    },
    {
      name: 'categories',
      type: 'relationship',
      relationTo: 'categories',
      hasMany: true,
      label: 'Categories to Display',
    },
    {
      type: 'row',
      fields: [
        {
          name: 'layout',
          type: 'select',
          label: 'Display Style',
          options: [
            { label: 'Cards with Images', value: 'cards' },
            { label: 'Minimal Grid', value: 'grid' },
            { label: 'Pills / Badges', value: 'pills' },
          ],
          defaultValue: 'cards',
          admin: { width: '50%' },
        },
        {
          name: 'columns',
          type: 'select',
          label: 'Grid Columns',
          options: [
            { label: '2 Columns', value: '2' },
            { label: '3 Columns', value: '3' },
            { label: '4 Columns', value: '4' },
            { label: '6 Columns', value: '6' },
          ],
          defaultValue: '4',
          admin: { width: '50%' },
        },
      ],
    },
    {
      name: 'viewAllLink',
      type: 'text',
      label: 'View All Products URL',
      // No defaultValue — leaving this null ensures the runtime resolvedViewAllLink fallback
      // (`viewAllLink ?? productsUrl`) uses the dynamic URL from WebsiteSettings, not a
      // hardcoded string stored in the database when the block is first created.
    },
  ],
}
