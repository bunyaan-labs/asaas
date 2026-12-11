import type { Block } from 'payload'

export const FeaturedProductsBlock: Block = {
  slug: 'featuredProducts',
  imageURL: 'https://cloud.bunyaan.co.uk/featurd-products.png',
  labels: {
    singular: 'Featured Products',
    plural: 'Featured Products Blocks',
  },
  interfaceName: 'FeaturedProductsBlockProps',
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
      type: 'row',
      fields: [
        {
          name: 'selectionMode',
          type: 'select',
          label: 'Selection Mode',
          options: [
            { label: 'Manual — pick specific products', value: 'manual' },
            { label: 'Dynamic — by category & sort', value: 'dynamic' },
          ],
          defaultValue: 'manual',
          admin: { width: '50%' },
        },
        {
          name: 'limit',
          type: 'number',
          label: 'Number of Products',
          defaultValue: 4,
          min: 1,
          max: 12,
          admin: { width: '50%' },
        },
      ],
    },
    {
      name: 'products',
      type: 'relationship',
      relationTo: 'products',
      hasMany: true,
      label: 'Products',
      admin: {
        condition: (_, siblingData) => siblingData?.selectionMode === 'manual',
      },
    },
    {
      name: 'category',
      type: 'relationship',
      relationTo: 'categories',
      label: 'Filter by Category',
      admin: {
        condition: (_, siblingData) => siblingData?.selectionMode === 'dynamic',
      },
    },
    {
      name: 'sort',
      type: 'select',
      label: 'Sort Order',
      options: [
        { label: 'Newest First', value: '-createdAt' },
        { label: 'Oldest First', value: 'createdAt' },
        { label: 'Top Rated', value: '-social.ratingsAverage' },
      ],
      defaultValue: '-createdAt',
      admin: {
        condition: (_, siblingData) => siblingData?.selectionMode === 'dynamic',
      },
    },
    {
      name: 'layout',
      type: 'select',
      label: 'Layout',
      options: [
        { label: 'Grid', value: 'grid' },
        { label: 'Carousel', value: 'carousel' },
      ],
      defaultValue: 'grid',
    },
    {
      name: 'viewAllLink',
      type: 'text',
      label: 'View All Link (URL)',
      // No defaultValue — leaving this null ensures the runtime resolvedViewAllLink fallback
      // (`viewAllLink ?? productsUrl`) uses the dynamic URL from WebsiteSettings, not a
      // hardcoded string stored in the database when the block is first created.
    },
  ],
}
